const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Create sale (checkout)
router.post('/checkout', authenticate, async (req, res) => {
  try {
    const { items, paymentMethod, amountPaid, discount: billDiscount, notes } = req.body;

    // Validate items
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty.' });
    }

    if (!paymentMethod || !['CASH', 'UPI', 'CARD'].includes(paymentMethod)) {
      return res.status(400).json({ error: 'Invalid payment method.' });
    }

    // Get store settings for tax rate
    const settings = await prisma.storeSettings.findFirst();
    const taxRate = settings?.taxRate || 0;

    // Validate all products and check stock
    const productIds = items.map(item => item.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, active: true }
    });

    if (products.length !== items.length) {
      return res.status(400).json({ error: 'Some products are invalid or inactive.' });
    }

    // Build a map for quick lookup
    const productMap = {};
    products.forEach(p => { productMap[p.id] = p; });

    // Validate stock and calculate server-side totals
    let subtotal = 0;
    const saleItems = [];

    for (const item of items) {
      const product = productMap[item.productId];
      if (!product) {
        return res.status(400).json({ error: `Product not found: ${item.productId}` });
      }

      const qty = parseInt(item.quantity);
      if (!qty || qty <= 0) {
        return res.status(400).json({ error: `Invalid quantity for ${product.name}.` });
      }

      if (qty > product.stock) {
        return res.status(400).json({ error: `Insufficient stock for ${product.name}. Available: ${product.stock}` });
      }

      const itemDiscount = parseFloat(item.discount) || 0;
      if (itemDiscount < 0 || itemDiscount > product.sellingPrice * qty) {
        return res.status(400).json({ error: `Invalid discount for ${product.name}.` });
      }

      const itemTotal = (product.sellingPrice * qty) - itemDiscount;
      subtotal += itemTotal;

      saleItems.push({
        productId: product.id,
        quantity: qty,
        price: product.sellingPrice,
        discount: itemDiscount,
        total: itemTotal
      });
    }

    // Apply bill-level discount
    const totalDiscount = (parseFloat(billDiscount) || 0);
    if (totalDiscount < 0 || totalDiscount > subtotal) {
      return res.status(400).json({ error: 'Invalid bill discount.' });
    }

    const afterDiscount = subtotal - totalDiscount;
    const tax = afterDiscount * (taxRate / 100);
    const total = afterDiscount + tax;
    const paid = parseFloat(amountPaid);

    if (paymentMethod === 'CASH' && paid < total) {
      return res.status(400).json({ error: `Insufficient payment. Total: ₹${total.toFixed(2)}` });
    }

    const change = paymentMethod === 'CASH' ? Math.max(0, paid - total) : 0;
    const finalPaid = paymentMethod === 'CASH' ? paid : total;

    // Execute transaction
    const sale = await prisma.$transaction(async (tx) => {
      // Create sale
      const newSale = await tx.sale.create({
        data: {
          userId: req.user.id,
          subtotal,
          discount: totalDiscount,
          tax,
          taxRate,
          total,
          amountPaid: finalPaid,
          change,
          paymentMethod,
          notes: notes || null,
          items: {
            create: saleItems
          }
        },
        include: {
          items: { include: { product: true } },
          user: { select: { id: true, name: true, email: true } }
        }
      });

      // Deduct stock and create inventory movements
      for (const item of saleItems) {
        const product = productMap[item.productId];
        
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } }
        });

        await tx.inventoryMovement.create({
          data: {
            productId: item.productId,
            userId: req.user.id,
            previousStock: product.stock,
            newStock: product.stock - item.quantity,
            quantity: -item.quantity,
            movementType: 'SALE',
            reason: `Sale #${newSale.transactionId}`,
            referenceId: newSale.transactionId
          }
        });
      }

      return newSale;
    });

    res.status(201).json({
      sale,
      message: 'Sale completed successfully.',
      receipt: {
        transactionId: sale.transactionId,
        date: sale.createdAt,
        cashier: sale.user.name,
        items: sale.items,
        subtotal: sale.subtotal,
        discount: sale.discount,
        tax: sale.tax,
        total: sale.total,
        amountPaid: sale.amountPaid,
        change: sale.change,
        paymentMethod: sale.paymentMethod
      }
    });
  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).json({ error: 'Checkout failed. Please try again.' });
  }
});

// Get all sales (with filters)
router.get('/', authenticate, async (req, res) => {
  try {
    const { startDate, endDate, cashier, paymentMethod, search, page = 1, limit = 20 } = req.query;
    const where = {};

    // Cashiers can only see their own sales
    if (req.user.role === 'CASHIER') {
      where.userId = req.user.id;
    } else if (cashier) {
      where.userId = parseInt(cashier);
    }

    if (paymentMethod) {
      where.paymentMethod = paymentMethod;
    }

    if (search) {
      where.transactionId = { contains: search, mode: 'insensitive' };
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [sales, total] = await Promise.all([
      prisma.sale.findMany({
        where,
        include: {
          user: { select: { id: true, name: true } },
          items: { include: { product: { select: { name: true, sku: true } } } }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit)
      }),
      prisma.sale.count({ where })
    ]);

    // Calculate summary
    const allSales = await prisma.sale.findMany({ where, select: { total: true } });
    const totalRevenue = allSales.reduce((sum, s) => sum + s.total, 0);

    res.json({
      sales,
      total,
      totalRevenue,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    console.error('Get sales error:', error);
    res.status(500).json({ error: 'Failed to fetch sales.' });
  }
});

// Get single sale/receipt
router.get('/:id', authenticate, async (req, res) => {
  try {
    const idOrTxn = req.params.id;
    let where;

    if (isNaN(idOrTxn)) {
      where = { transactionId: idOrTxn };
    } else {
      where = { id: parseInt(idOrTxn) };
    }

    const sale = await prisma.sale.findFirst({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: { include: { product: { select: { name: true, sku: true, unit: true } } } }
      }
    });

    if (!sale) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    // Cashiers can only view their own sales
    if (req.user.role === 'CASHIER' && sale.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    // Get store settings for receipt
    const settings = await prisma.storeSettings.findFirst();

    res.json({ sale, storeSettings: settings });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch transaction.' });
  }
});

// Delete unwanted transaction (Admin only)
router.delete('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const sale = await prisma.sale.findUnique({ where: { id } });

    if (!sale) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.inventoryMovement.deleteMany({
        where: { referenceId: sale.transactionId }
      });
      await tx.sale.delete({ where: { id } });
    });

    res.json({ message: 'Transaction deleted successfully.' });
  } catch (error) {
    console.error('Delete sale error:', error);
    res.status(500).json({ error: 'Failed to delete transaction.' });
  }
});

module.exports = router;
