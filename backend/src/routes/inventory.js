const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Get inventory movements
router.get('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { productId, type, startDate, endDate, page = 1, limit = 30 } = req.query;
    const where = { product: { active: true } };

    if (productId) where.productId = parseInt(productId);
    if (type) where.movementType = type;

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

    const [movements, total] = await Promise.all([
      prisma.inventoryMovement.findMany({
        where,
        include: {
          product: { select: { name: true, sku: true } },
          user: { select: { name: true } }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit)
      }),
      prisma.inventoryMovement.count({ where })
    ]);

    res.json({
      movements,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch inventory movements.' });
  }
});

// Get inventory summary
router.get('/summary', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { active: true },
      include: { category: true }
    });

    const totalProducts = products.length;
    const totalValue = products.reduce((sum, p) => sum + (p.sellingPrice * p.stock), 0);
    const totalCost = products.reduce((sum, p) => sum + (p.purchasePrice * p.stock), 0);
    const lowStockProducts = products.filter(p => p.stock > 0 && p.stock <= p.minStock);
    const outOfStockProducts = products.filter(p => p.stock === 0);

    res.json({
      totalProducts,
      totalValue,
      totalCost,
      lowStockCount: lowStockProducts.length,
      outOfStockCount: outOfStockProducts.length,
      lowStockProducts,
      outOfStockProducts
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch inventory summary.' });
  }
});

module.exports = router;
