const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Get dashboard data
router.get('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      totalProducts,
      products,
      todaySales,
      totalTransactions,
      cashierCount,
      recentTransactions
    ] = await Promise.all([
      prisma.product.count({ where: { active: true } }),
      prisma.product.findMany({ where: { active: true }, select: { stock: true, sellingPrice: true, minStock: true } }),
      prisma.sale.findMany({ where: { createdAt: { gte: today, lt: tomorrow }, items: { some: { product: { active: true } } } }, select: { total: true } }),
      prisma.sale.count({ where: { items: { some: { product: { active: true } } } } }),
      prisma.user.count({ where: { role: 'CASHIER', active: true } }),
      prisma.sale.findMany({
        where: { items: { some: { product: { active: true } } } },
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { name: true } },
          items: { where: { product: { active: true } }, select: { quantity: true } }
        }
      })
    ]);

    const totalInventoryValue = products.reduce((sum, p) => sum + (p.sellingPrice * p.stock), 0);
    const lowStockCount = products.filter(p => p.stock > 0 && p.stock <= p.minStock).length;
    const outOfStockCount = products.filter(p => p.stock === 0).length;
    const todayTotalSales = todaySales.reduce((sum, s) => sum + s.total, 0);

    res.json({
      totalProducts,
      totalInventoryValue,
      todayTotalSales,
      todaySalesCount: todaySales.length,
      totalTransactions,
      lowStockCount,
      outOfStockCount,
      cashierCount,
      recentTransactions: recentTransactions.map(t => ({
        id: t.id,
        transactionId: t.transactionId,
        total: t.total,
        paymentMethod: t.paymentMethod,
        cashier: t.user.name,
        itemCount: t.items.reduce((sum, i) => sum + i.quantity, 0),
        createdAt: t.createdAt
      }))
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard data.' });
  }
});

// Sales analytics
router.get('/analytics', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { period = '7days' } = req.query;

    let startDate = new Date();
    if (period === '7days') startDate.setDate(startDate.getDate() - 7);
    else if (period === '30days') startDate.setDate(startDate.getDate() - 30);
    else if (period === '90days') startDate.setDate(startDate.getDate() - 90);
    else startDate.setDate(startDate.getDate() - 7);
    startDate.setHours(0, 0, 0, 0);

    // Get daily sales for chart (only sales with active/available products)
    const sales = await prisma.sale.findMany({
      where: {
        createdAt: { gte: startDate },
        items: { some: { product: { active: true } } }
      },
      select: { total: true, createdAt: true, discount: true, tax: true },
      orderBy: { createdAt: 'asc' }
    });

    // Group sales by date
    const dailySales = {};
    sales.forEach(sale => {
      const dateKey = sale.createdAt.toISOString().split('T')[0];
      if (!dailySales[dateKey]) {
        dailySales[dateKey] = { date: dateKey, revenue: 0, transactions: 0, discount: 0, tax: 0 };
      }
      dailySales[dateKey].revenue += sale.total;
      dailySales[dateKey].transactions += 1;
      dailySales[dateKey].discount += sale.discount;
      dailySales[dateKey].tax += sale.tax;
    });

    // Only include dates that have actual recorded transactions (no un-entered zero-padded dates)
    const chartData = Object.values(dailySales).sort((a, b) => a.date.localeCompare(b.date));

    // Top selling products - only active/available products with real quantities sold
    const topProductsRaw = await prisma.saleItem.groupBy({
      by: ['productId'],
      _sum: { quantity: true, total: true },
      where: {
        sale: { createdAt: { gte: startDate } },
        product: { active: true }
      },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 20
    });

    // Filter out entries with null/zero quantities
    const topProductsFiltered = topProductsRaw.filter(
      tp => tp._sum.quantity !== null && tp._sum.quantity > 0
    );

    const topProductIds = topProductsFiltered.map(tp => tp.productId);
    const topProductDetails = await prisma.product.findMany({
      where: { id: { in: topProductIds }, active: true },
      select: { id: true, name: true, sku: true }
    });

    const topProductsData = topProductsFiltered
      .map(tp => {
        const product = topProductDetails.find(p => p.id === tp.productId);
        if (!product) return null;
        return {
          name: product.name,
          sku: product.sku,
          quantitySold: tp._sum.quantity,
          revenue: tp._sum.total || 0
        };
      })
      .filter(Boolean)
      .slice(0, 10);

    // Category performance (only active/available products)
    const categoryPerformance = await prisma.$queryRaw`
      SELECT c.name as category, SUM(si.quantity) as "quantitySold", SUM(si.total) as revenue
      FROM "SaleItem" si
      JOIN "Product" p ON si."productId" = p.id
      JOIN "Category" c ON p."categoryId" = c.id
      JOIN "Sale" s ON si."saleId" = s.id
      WHERE s."createdAt" >= ${startDate} AND p.active = true
      GROUP BY c.name
      ORDER BY revenue DESC
    `;

    // Payment method breakdown (only sales with active/available products)
    const paymentBreakdown = await prisma.sale.groupBy({
      by: ['paymentMethod'],
      _sum: { total: true },
      _count: true,
      where: {
        createdAt: { gte: startDate },
        items: { some: { product: { active: true } } }
      }
    });

    res.json({
      chartData,
      topProducts: topProductsData,
      categoryPerformance: categoryPerformance.map(cp => ({
        category: cp.category,
        quantitySold: Number(cp.quantitySold),
        revenue: Number(cp.revenue)
      })),
      paymentBreakdown: paymentBreakdown.map(pb => ({
        method: pb.paymentMethod,
        total: pb._sum.total,
        count: pb._count
      })),
      summary: {
        totalRevenue: sales.reduce((sum, s) => sum + s.total, 0),
        totalTransactions: sales.length,
        averageOrderValue: sales.length > 0 ? sales.reduce((sum, s) => sum + s.total, 0) / sales.length : 0,
        totalDiscount: sales.reduce((sum, s) => sum + s.discount, 0),
        totalTax: sales.reduce((sum, s) => sum + s.tax, 0)
      }
    });
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch analytics.' });
  }
});

module.exports = router;
