const express = require('express');
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Get all cashiers (Admin only)
router.get('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: { role: 'CASHIER' },
      select: { id: true, name: true, email: true, active: true, createdAt: true,
        _count: { select: { sales: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ users });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users.' });
  }
});

// Create cashier (Admin only)
router.post('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format.' });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(400).json({ error: 'Email already in use.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: 'CASHIER'
      },
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true }
    });

    res.status(201).json({ user, message: 'Cashier created successfully.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create cashier.' });
  }
});

// Update cashier (Admin only)
router.put('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, email, password, active } = req.body;

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing || existing.role !== 'CASHIER') {
      return res.status(404).json({ error: 'Cashier not found.' });
    }

    if (email && email !== existing.email) {
      const dupEmail = await prisma.user.findUnique({ where: { email } });
      if (dupEmail) {
        return res.status(400).json({ error: 'Email already in use.' });
      }
    }

    const data = {};
    if (name) data.name = name;
    if (email) data.email = email;
    if (active !== undefined) data.active = active;
    if (password) {
      if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      data.password = await bcrypt.hash(password, 10);
    }

    const user = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true }
    });

    res.json({ user, message: 'Cashier updated successfully.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update cashier.' });
  }
});

// Delete cashier (Admin only)
router.delete('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user || user.role !== 'CASHIER') {
      return res.status(404).json({ error: 'Cashier not found.' });
    }

    // Soft delete - deactivate
    await prisma.user.update({
      where: { id },
      data: { active: false }
    });

    res.json({ message: 'Cashier deactivated successfully.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete cashier.' });
  }
});

module.exports = router;
