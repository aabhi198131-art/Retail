const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Get all products (with filtering, search, pagination)
router.get('/', authenticate, async (req, res) => {
  try {
    const { search, category, sort, order, lowStock, outOfStock, page = 1, limit = 50 } = req.query;
    const where = { active: true };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } }
      ];
    }

    if (category) {
      where.categoryId = parseInt(category);
    }

    if (lowStock === 'true') {
      where.stock = { gt: 0 };
    }

    if (outOfStock === 'true') {
      where.stock = 0;
    }

    let orderBy = { createdAt: 'desc' };
    if (sort) {
      orderBy = { [sort]: order === 'asc' ? 'asc' : 'desc' };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    if (lowStock === 'true') {
      const allInStock = await prisma.product.findMany({
        where,
        include: { category: true },
        orderBy
      });
      const lowStockProducts = allInStock.filter(p => p.stock <= p.minStock);
      const paginated = lowStockProducts.slice(skip, skip + parseInt(limit));
      return res.json({
        products: paginated,
        total: lowStockProducts.length,
        page: parseInt(page),
        totalPages: Math.ceil(lowStockProducts.length / parseInt(limit))
      });
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: { category: true },
        orderBy,
        skip,
        take: parseInt(limit)
      }),
      prisma.product.count({ where })
    ]);

    res.json({
      products,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Failed to fetch products.' });
  }
});

// Search products for POS
router.get('/search', authenticate, async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 1) {
      return res.json({ products: [] });
    }

    const products = await prisma.product.findMany({
      where: {
        active: true,
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { sku: { contains: q, mode: 'insensitive' } },
          { barcode: { equals: q } }
        ]
      },
      include: { category: true },
      take: 20
    });

    res.json({ products });
  } catch (error) {
    res.status(500).json({ error: 'Search failed.' });
  }
});

// Get single product
router.get('/:id', authenticate, async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { category: true, inventoryMovements: { take: 10, orderBy: { createdAt: 'desc' }, include: { user: { select: { name: true } } } } }
    });

    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    res.json({ product });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch product.' });
  }
});

// Create product (Admin only)
router.post('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { name, sku, barcode, description, categoryId, purchasePrice, sellingPrice, stock, minStock, unit, image } = req.body;

    // Validation
    if (!name || !sku || !categoryId || purchasePrice === undefined || sellingPrice === undefined) {
      return res.status(400).json({ error: 'Name, SKU, category, purchase price, and selling price are required.' });
    }

    if (purchasePrice < 0 || sellingPrice < 0) {
      return res.status(400).json({ error: 'Prices must be non-negative.' });
    }

    if (stock !== undefined && stock < 0) {
      return res.status(400).json({ error: 'Stock cannot be negative.' });
    }

    // Check duplicate SKU
    const existingSku = await prisma.product.findUnique({ where: { sku } });
    if (existingSku) {
      return res.status(400).json({ error: 'A product with this SKU already exists.' });
    }

    // Check duplicate barcode
    if (barcode) {
      const existingBarcode = await prisma.product.findUnique({ where: { barcode } });
      if (existingBarcode) {
        return res.status(400).json({ error: 'A product with this barcode already exists.' });
      }
    }

    // Check category exists
    const category = await prisma.category.findUnique({ where: { id: parseInt(categoryId) } });
    if (!category) {
      return res.status(400).json({ error: 'Invalid category.' });
    }

    const product = await prisma.product.create({
      data: {
        name,
        sku,
        barcode: barcode || null,
        description: description || null,
        categoryId: parseInt(categoryId),
        purchasePrice: parseFloat(purchasePrice),
        sellingPrice: parseFloat(sellingPrice),
        stock: parseInt(stock) || 0,
        minStock: parseInt(minStock) || 5,
        unit: unit || 'pcs',
        image: image || null
      },
      include: { category: true }
    });

    // Create initial inventory movement if stock > 0
    if (product.stock > 0) {
      await prisma.inventoryMovement.create({
        data: {
          productId: product.id,
          userId: req.user.id,
          previousStock: 0,
          newStock: product.stock,
          quantity: product.stock,
          movementType: 'PURCHASE',
          reason: 'Initial stock'
        }
      });
    }

    res.status(201).json({ product, message: 'Product created successfully.' });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Failed to create product.' });
  }
});

// Update product (Admin only)
router.put('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, sku, barcode, description, categoryId, purchasePrice, sellingPrice, minStock, unit, image } = req.body;

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    // Check duplicate SKU (excluding current product)
    if (sku && sku !== existing.sku) {
      const dupSku = await prisma.product.findUnique({ where: { sku } });
      if (dupSku) {
        return res.status(400).json({ error: 'A product with this SKU already exists.' });
      }
    }

    // Check duplicate barcode
    if (barcode && barcode !== existing.barcode) {
      const dupBarcode = await prisma.product.findUnique({ where: { barcode } });
      if (dupBarcode) {
        return res.status(400).json({ error: 'A product with this barcode already exists.' });
      }
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        name: name || existing.name,
        sku: sku || existing.sku,
        barcode: barcode !== undefined ? (barcode || null) : existing.barcode,
        description: description !== undefined ? description : existing.description,
        categoryId: categoryId ? parseInt(categoryId) : existing.categoryId,
        purchasePrice: purchasePrice !== undefined ? parseFloat(purchasePrice) : existing.purchasePrice,
        sellingPrice: sellingPrice !== undefined ? parseFloat(sellingPrice) : existing.sellingPrice,
        minStock: minStock !== undefined ? parseInt(minStock) : existing.minStock,
        unit: unit || existing.unit,
        image: image !== undefined ? image : existing.image
      },
      include: { category: true }
    });

    res.json({ product, message: 'Product updated successfully.' });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

// Update stock (Admin only)
router.put('/:id/stock', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { quantity, type, reason } = req.body;

    if (!quantity || !type) {
      return res.status(400).json({ error: 'Quantity and type are required.' });
    }

    const qty = parseInt(quantity);
    if (qty <= 0) {
      return res.status(400).json({ error: 'Quantity must be positive.' });
    }

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    let newStock;
    let movementType;

    if (type === 'add') {
      newStock = product.stock + qty;
      movementType = 'PURCHASE';
    } else if (type === 'remove') {
      if (qty > product.stock) {
        return res.status(400).json({ error: 'Cannot remove more than available stock.' });
      }
      newStock = product.stock - qty;
      movementType = 'ADJUSTMENT';
    } else if (type === 'set') {
      newStock = qty;
      movementType = 'ADJUSTMENT';
    } else {
      return res.status(400).json({ error: 'Invalid stock update type. Use add, remove, or set.' });
    }

    const [updatedProduct, movement] = await prisma.$transaction([
      prisma.product.update({
        where: { id },
        data: { stock: newStock },
        include: { category: true }
      }),
      prisma.inventoryMovement.create({
        data: {
          productId: id,
          userId: req.user.id,
          previousStock: product.stock,
          newStock,
          quantity: type === 'remove' ? -qty : (type === 'set' ? newStock - product.stock : qty),
          movementType,
          reason: reason || `Stock ${type}: ${qty} units`
        }
      })
    ]);

    res.json({ product: updatedProduct, movement, message: 'Stock updated successfully.' });
  } catch (error) {
    console.error('Update stock error:', error);
    res.status(500).json({ error: 'Failed to update stock.' });
  }
});

// Delete product (Admin only - soft delete)
router.delete('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    await prisma.product.update({
      where: { id },
      data: { active: false }
    });

    res.json({ message: 'Product deleted successfully.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete product.' });
  }
});

// Get low stock products
router.get('/alerts/low-stock', authenticate, async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { active: true },
      include: { category: true }
    });

    const lowStock = products.filter(p => p.stock > 0 && p.stock <= p.minStock);
    const outOfStock = products.filter(p => p.stock === 0);

    res.json({ lowStock, outOfStock });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch alerts.' });
  }
});

module.exports = router;
