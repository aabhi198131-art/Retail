const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding SmartRetail database...\n');

  // Create store settings
  const settings = await prisma.storeSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      storeName: 'SmartRetail Supermarket',
      address: '42 MG Road, Bengaluru, Karnataka 560001',
      phone: '+91 98765 43210',
      email: 'store@smartretail.com',
      taxRate: 5,
      currency: 'INR',
      currencySymbol: '₹',
      receiptFooter: 'Thank you for shopping at SmartRetail! Visit again.'
    }
  });
  console.log('✅ Store settings created');

  // Create Admin
  const adminPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@smartretail.com' },
    update: {},
    create: {
      name: 'Admin User',
      email: 'admin@smartretail.com',
      password: adminPassword,
      role: 'ADMIN'
    }
  });
  console.log('✅ Admin created: admin@smartretail.com / admin123');

  // Create Cashiers
  const cashierPassword = await bcrypt.hash('cashier123', 10);
  const cashier1 = await prisma.user.upsert({
    where: { email: 'rahul@smartretail.com' },
    update: {},
    create: {
      name: 'Rahul Sharma',
      email: 'rahul@smartretail.com',
      password: cashierPassword,
      role: 'CASHIER'
    }
  });
  const cashier2 = await prisma.user.upsert({
    where: { email: 'priya@smartretail.com' },
    update: {},
    create: {
      name: 'Priya Patel',
      email: 'priya@smartretail.com',
      password: cashierPassword,
      role: 'CASHIER'
    }
  });
  console.log('✅ Cashiers created: rahul@smartretail.com / cashier123, priya@smartretail.com / cashier123');

  // Create Categories
  const categories = await Promise.all([
    prisma.category.upsert({ where: { name: 'Groceries' }, update: {}, create: { name: 'Groceries', description: 'Essential grocery items and staples' } }),
    prisma.category.upsert({ where: { name: 'Beverages' }, update: {}, create: { name: 'Beverages', description: 'Drinks, juices, and refreshments' } }),
    prisma.category.upsert({ where: { name: 'Dairy' }, update: {}, create: { name: 'Dairy', description: 'Milk, cheese, yogurt, and dairy products' } }),
    prisma.category.upsert({ where: { name: 'Snacks' }, update: {}, create: { name: 'Snacks', description: 'Chips, biscuits, and packaged snacks' } }),
    prisma.category.upsert({ where: { name: 'Personal Care' }, update: {}, create: { name: 'Personal Care', description: 'Soaps, shampoos, and hygiene products' } }),
    prisma.category.upsert({ where: { name: 'Household Items' }, update: {}, create: { name: 'Household Items', description: 'Cleaning supplies and home essentials' } }),
    prisma.category.upsert({ where: { name: 'Fruits & Vegetables' }, update: {}, create: { name: 'Fruits & Vegetables', description: 'Fresh fruits and vegetables' } }),
  ]);
  console.log('✅ 7 Categories created');

  const [groceries, beverages, dairy, snacks, personalCare, household, fruitsVeg] = categories;

  // Create Products (30+ products)
  const productsData = [
    // Groceries
    { name: 'Basmati Rice (5kg)', sku: 'GRC-001', barcode: '8901234560001', categoryId: groceries.id, purchasePrice: 320, sellingPrice: 399, stock: 50, minStock: 10, unit: 'pack' },
    { name: 'Toor Dal (1kg)', sku: 'GRC-002', barcode: '8901234560002', categoryId: groceries.id, purchasePrice: 110, sellingPrice: 145, stock: 80, minStock: 15, unit: 'pack' },
    { name: 'Sunflower Oil (1L)', sku: 'GRC-003', barcode: '8901234560003', categoryId: groceries.id, purchasePrice: 120, sellingPrice: 160, stock: 40, minStock: 10, unit: 'bottle' },
    { name: 'Wheat Flour (5kg)', sku: 'GRC-004', barcode: '8901234560004', categoryId: groceries.id, purchasePrice: 180, sellingPrice: 235, stock: 35, minStock: 10, unit: 'pack' },
    { name: 'Sugar (1kg)', sku: 'GRC-005', barcode: '8901234560005', categoryId: groceries.id, purchasePrice: 38, sellingPrice: 48, stock: 100, minStock: 20, unit: 'pack' },
    { name: 'Salt (1kg)', sku: 'GRC-006', barcode: '8901234560006', categoryId: groceries.id, purchasePrice: 18, sellingPrice: 25, stock: 120, minStock: 20, unit: 'pack' },

    // Beverages
    { name: 'Coca Cola (500ml)', sku: 'BEV-001', barcode: '8901234560007', categoryId: beverages.id, purchasePrice: 28, sellingPrice: 40, stock: 150, minStock: 30, unit: 'bottle' },
    { name: 'Mango Juice (1L)', sku: 'BEV-002', barcode: '8901234560008', categoryId: beverages.id, purchasePrice: 70, sellingPrice: 99, stock: 60, minStock: 15, unit: 'pack' },
    { name: 'Green Tea (25 bags)', sku: 'BEV-003', barcode: '8901234560009', categoryId: beverages.id, purchasePrice: 120, sellingPrice: 175, stock: 30, minStock: 8, unit: 'box' },
    { name: 'Mineral Water (1L)', sku: 'BEV-004', barcode: '8901234560010', categoryId: beverages.id, purchasePrice: 15, sellingPrice: 20, stock: 200, minStock: 50, unit: 'bottle' },

    // Dairy
    { name: 'Full Cream Milk (1L)', sku: 'DRY-001', barcode: '8901234560011', categoryId: dairy.id, purchasePrice: 52, sellingPrice: 65, stock: 3, minStock: 10, unit: 'pack' },
    { name: 'Curd (400g)', sku: 'DRY-002', barcode: '8901234560012', categoryId: dairy.id, purchasePrice: 30, sellingPrice: 40, stock: 25, minStock: 10, unit: 'cup' },
    { name: 'Paneer (200g)', sku: 'DRY-003', barcode: '8901234560013', categoryId: dairy.id, purchasePrice: 60, sellingPrice: 80, stock: 20, minStock: 5, unit: 'pack' },
    { name: 'Butter (100g)', sku: 'DRY-004', barcode: '8901234560014', categoryId: dairy.id, purchasePrice: 42, sellingPrice: 56, stock: 0, minStock: 5, unit: 'pack' },
    { name: 'Cheese Slices (10 pcs)', sku: 'DRY-005', barcode: '8901234560015', categoryId: dairy.id, purchasePrice: 90, sellingPrice: 120, stock: 15, minStock: 5, unit: 'pack' },

    // Snacks
    { name: 'Lays Classic (52g)', sku: 'SNK-001', barcode: '8901234560016', categoryId: snacks.id, purchasePrice: 15, sellingPrice: 20, stock: 100, minStock: 25, unit: 'pack' },
    { name: 'Marie Gold Biscuits', sku: 'SNK-002', barcode: '8901234560017', categoryId: snacks.id, purchasePrice: 22, sellingPrice: 30, stock: 80, minStock: 20, unit: 'pack' },
    { name: 'Kurkure (90g)', sku: 'SNK-003', barcode: '8901234560018', categoryId: snacks.id, purchasePrice: 15, sellingPrice: 20, stock: 90, minStock: 20, unit: 'pack' },
    { name: 'Dark Chocolate Bar', sku: 'SNK-004', barcode: '8901234560019', categoryId: snacks.id, purchasePrice: 70, sellingPrice: 99, stock: 2, minStock: 5, unit: 'pcs' },
    { name: 'Mixture Namkeen (200g)', sku: 'SNK-005', barcode: '8901234560020', categoryId: snacks.id, purchasePrice: 40, sellingPrice: 55, stock: 45, minStock: 10, unit: 'pack' },

    // Personal Care
    { name: 'Dove Shampoo (180ml)', sku: 'PC-001', barcode: '8901234560021', categoryId: personalCare.id, purchasePrice: 140, sellingPrice: 189, stock: 25, minStock: 8, unit: 'bottle' },
    { name: 'Colgate Toothpaste (100g)', sku: 'PC-002', barcode: '8901234560022', categoryId: personalCare.id, purchasePrice: 70, sellingPrice: 95, stock: 40, minStock: 10, unit: 'tube' },
    { name: 'Dettol Soap (75g)', sku: 'PC-003', barcode: '8901234560023', categoryId: personalCare.id, purchasePrice: 32, sellingPrice: 45, stock: 60, minStock: 15, unit: 'pcs' },
    { name: 'Face Wash (100ml)', sku: 'PC-004', barcode: '8901234560024', categoryId: personalCare.id, purchasePrice: 100, sellingPrice: 149, stock: 0, minStock: 5, unit: 'tube' },

    // Household Items
    { name: 'Vim Dish Wash (500ml)', sku: 'HH-001', barcode: '8901234560025', categoryId: household.id, purchasePrice: 55, sellingPrice: 75, stock: 35, minStock: 10, unit: 'bottle' },
    { name: 'Surf Excel (1kg)', sku: 'HH-002', barcode: '8901234560026', categoryId: household.id, purchasePrice: 160, sellingPrice: 215, stock: 20, minStock: 8, unit: 'pack' },
    { name: 'Harpic (500ml)', sku: 'HH-003', barcode: '8901234560027', categoryId: household.id, purchasePrice: 80, sellingPrice: 109, stock: 4, minStock: 5, unit: 'bottle' },
    { name: 'Garbage Bags (30 pcs)', sku: 'HH-004', barcode: '8901234560028', categoryId: household.id, purchasePrice: 60, sellingPrice: 85, stock: 30, minStock: 10, unit: 'pack' },

    // Fruits & Vegetables
    { name: 'Bananas (1 dozen)', sku: 'FV-001', barcode: '8901234560029', categoryId: fruitsVeg.id, purchasePrice: 40, sellingPrice: 60, stock: 25, minStock: 5, unit: 'dozen' },
    { name: 'Tomatoes (1kg)', sku: 'FV-002', barcode: '8901234560030', categoryId: fruitsVeg.id, purchasePrice: 25, sellingPrice: 40, stock: 30, minStock: 5, unit: 'kg' },
    { name: 'Onions (1kg)', sku: 'FV-003', barcode: '8901234560031', categoryId: fruitsVeg.id, purchasePrice: 30, sellingPrice: 45, stock: 40, minStock: 10, unit: 'kg' },
    { name: 'Apples (1kg)', sku: 'FV-004', barcode: '8901234560032', categoryId: fruitsVeg.id, purchasePrice: 120, sellingPrice: 180, stock: 15, minStock: 5, unit: 'kg' },
    { name: 'Potatoes (1kg)', sku: 'FV-005', barcode: '8901234560033', categoryId: fruitsVeg.id, purchasePrice: 20, sellingPrice: 30, stock: 50, minStock: 10, unit: 'kg' },
  ];

  for (const product of productsData) {
    await prisma.product.upsert({
      where: { sku: product.sku },
      update: {
        name: product.name,
        categoryId: product.categoryId,
        purchasePrice: product.purchasePrice,
        sellingPrice: product.sellingPrice,
        minStock: product.minStock,
        unit: product.unit,
        barcode: product.barcode,
        active: true
      },
      create: product
    });
  }
  console.log('✅ 33 Products created (categoryId updated)');

  // Clean any previous/unwanted sales before seeding real-world sample sales
  await prisma.inventoryMovement.deleteMany({ where: { movementType: 'SALE' } });
  await prisma.saleItem.deleteMany({});
  await prisma.sale.deleteMany({});
  await prisma.product.updateMany({ where: { sku: 'GRC-001' }, data: { stock: 50 } });

  // Create realistic real-world sample sales transactions across recent days
  const daysAgo = (d) => {
    const dt = new Date();
    dt.setDate(dt.getDate() - d);
    return dt;
  };

  const sampleSales = [
    {
      userId: cashier1.id,
      subtotal: 574.00,
      discount: 20.00,
      tax: 27.70,
      taxRate: 5,
      total: 581.70,
      amountPaid: 600.00,
      change: 18.30,
      paymentMethod: 'CASH',
      createdAt: daysAgo(5),
      items: [
        { productId: 1, quantity: 1, price: 399, discount: 0, total: 399 },
        { productId: 6, quantity: 3, price: 25, discount: 0, total: 75 },
        { productId: 7, quantity: 2, price: 40, discount: 0, total: 80 },
        { productId: 16, quantity: 1, price: 20, discount: 0, total: 20 },
      ]
    },
    {
      userId: cashier2.id,
      subtotal: 429.00,
      discount: 0,
      tax: 21.45,
      taxRate: 5,
      total: 450.45,
      amountPaid: 450.45,
      change: 0,
      paymentMethod: 'UPI',
      createdAt: daysAgo(3),
      items: [
        { productId: 2, quantity: 2, price: 145, discount: 0, total: 290 },
        { productId: 12, quantity: 1, price: 40, discount: 0, total: 40 },
        { productId: 8, quantity: 1, price: 99, discount: 0, total: 99 },
      ]
    },
    {
      userId: cashier1.id,
      subtotal: 784.00,
      discount: 50.00,
      tax: 36.70,
      taxRate: 5,
      total: 770.70,
      amountPaid: 800.00,
      change: 29.30,
      paymentMethod: 'CASH',
      createdAt: daysAgo(2),
      items: [
        { productId: 3, quantity: 2, price: 160, discount: 0, total: 320 },
        { productId: 21, quantity: 1, price: 189, discount: 0, total: 189 },
        { productId: 26, quantity: 1, price: 215, discount: 0, total: 215 },
        { productId: 17, quantity: 2, price: 30, discount: 0, total: 60 },
      ]
    },
    {
      userId: cashier2.id,
      subtotal: 355.00,
      discount: 15.00,
      tax: 17.00,
      taxRate: 5,
      total: 357.00,
      amountPaid: 357.00,
      change: 0,
      paymentMethod: 'CARD',
      createdAt: daysAgo(1),
      items: [
        { productId: 13, quantity: 2, price: 80, discount: 0, total: 160 },
        { productId: 9, quantity: 1, price: 175, discount: 0, total: 175 },
        { productId: 16, quantity: 1, price: 20, discount: 0, total: 20 },
      ]
    },
    {
      userId: cashier1.id,
      subtotal: 253.00,
      discount: 0,
      tax: 12.65,
      taxRate: 5,
      total: 265.65,
      amountPaid: 300.00,
      change: 34.35,
      paymentMethod: 'CASH',
      createdAt: daysAgo(0),
      items: [
        { productId: 29, quantity: 2, price: 60, discount: 0, total: 120 },
        { productId: 31, quantity: 1, price: 45, discount: 0, total: 45 },
        { productId: 5, quantity: 1, price: 48, discount: 0, total: 48 },
        { productId: 18, quantity: 2, price: 20, discount: 0, total: 40 },
      ]
    }
  ];

  for (const saleData of sampleSales) {
    const { items, ...saleInfo } = saleData;
    const sale = await prisma.sale.create({
      data: {
        ...saleInfo,
        items: { create: items }
      }
    });
    console.log(`  📦 Sale #${sale.transactionId} created`);
  }
  console.log('✅ 5 Sample sales created');

  // Create inventory movements for the initial stock
  const allProducts = await prisma.product.findMany();
  for (const product of allProducts) {
    const existing = await prisma.inventoryMovement.findFirst({
      where: { productId: product.id, movementType: 'PURCHASE' }
    });
    if (!existing && product.stock > 0) {
      await prisma.inventoryMovement.create({
        data: {
          productId: product.id,
          userId: admin.id,
          previousStock: 0,
          newStock: product.stock,
          quantity: product.stock,
          movementType: 'PURCHASE',
          reason: 'Initial stock'
        }
      });
    }
  }
  console.log('✅ Inventory movements recorded\n');

  console.log('═══════════════════════════════════════════════════');
  console.log('  🎉 SmartRetail Database Seeded Successfully!');
  console.log('═══════════════════════════════════════════════════');
  console.log('');
  console.log('  Demo Credentials:');
  console.log('  ─────────────────');
  console.log('  Admin:   admin@smartretail.com / admin123');
  console.log('  Cashier: rahul@smartretail.com / cashier123');
  console.log('  Cashier: priya@smartretail.com / cashier123');
  console.log('');
  console.log('  Products: 33 | Categories: 7 | Sales: 5');
  console.log('  Low stock items: Milk, Chocolate, Harpic');
  console.log('  Out of stock items: Butter, Face Wash');
  console.log('═══════════════════════════════════════════════════\n');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
