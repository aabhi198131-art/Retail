const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Get store settings
router.get('/', authenticate, async (req, res) => {
  try {
    let settings = await prisma.storeSettings.findFirst();
    if (!settings) {
      settings = await prisma.storeSettings.create({
        data: {
          storeName: 'SmartRetail Store',
          address: '123 Main Street, City',
          phone: '+91 98765 43210',
          email: 'store@smartretail.com',
          taxRate: 5,
          currency: 'INR',
          currencySymbol: '₹',
          receiptFooter: 'Thank you for shopping with us!'
        }
      });
    }
    res.json({ settings });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch settings.' });
  }
});

// Update store settings (Admin only)
router.put('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { storeName, address, phone, email, taxRate, currency, currencySymbol, receiptFooter } = req.body;

    let settings = await prisma.storeSettings.findFirst();
    if (!settings) {
      settings = await prisma.storeSettings.create({ data: {} });
    }

    const updated = await prisma.storeSettings.update({
      where: { id: settings.id },
      data: {
        storeName: storeName !== undefined ? storeName : settings.storeName,
        address: address !== undefined ? address : settings.address,
        phone: phone !== undefined ? phone : settings.phone,
        email: email !== undefined ? email : settings.email,
        taxRate: taxRate !== undefined ? parseFloat(taxRate) : settings.taxRate,
        currency: currency !== undefined ? currency : settings.currency,
        currencySymbol: currencySymbol !== undefined ? currencySymbol : settings.currencySymbol,
        receiptFooter: receiptFooter !== undefined ? receiptFooter : settings.receiptFooter
      }
    });

    res.json({ settings: updated, message: 'Settings updated successfully.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update settings.' });
  }
});

module.exports = router;
