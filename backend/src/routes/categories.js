const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Get all categories
router.get('/', authenticate, async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      include: { _count: { select: { products: { where: { active: true } } } } },
      orderBy: { name: 'asc' }
    });
    res.json({ categories });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch categories.' });
  }
});

// Create category (Admin only)
router.post('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Category name is required.' });
    }

    const existing = await prisma.category.findUnique({ where: { name } });
    if (existing) {
      return res.status(400).json({ error: 'Category already exists.' });
    }

    const category = await prisma.category.create({
      data: { name, description: description || null }
    });

    res.status(201).json({ category, message: 'Category created successfully.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

// Update category (Admin only)
router.put('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Category name is required.' });
    }

    const existing = await prisma.category.findFirst({
      where: { name, NOT: { id } }
    });
    if (existing) {
      return res.status(400).json({ error: 'Category name already taken.' });
    }

    const category = await prisma.category.update({
      where: { id },
      data: { name, description: description !== undefined ? description : undefined }
    });

    res.json({ category, message: 'Category updated successfully.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update category.' });
  }
});

// Delete category (Admin only)
router.delete('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const force = req.query.force === 'true';

    const category = await prisma.category.findUnique({ where: { id } });
    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    const activeProductCount = await prisma.product.count({ where: { categoryId: id, active: true } });
    const totalProductCount = await prisma.product.count({ where: { categoryId: id } });

    if (activeProductCount > 0 && !force) {
      return res.status(400).json({
        error: `This category has ${activeProductCount} active product(s). Confirm force delete to move them to Uncategorized.`
      });
    }

    await prisma.$transaction(async (tx) => {
      if (totalProductCount > 0) {
        if (category.name === 'Uncategorized') {
          throw new Error('Cannot delete the Uncategorized fallback category while products still belong to it.');
        }
        let fallback = await tx.category.findUnique({ where: { name: 'Uncategorized' } });
        if (!fallback) {
          fallback = await tx.category.create({
            data: { name: 'Uncategorized', description: 'Products from deleted categories' }
          });
        }
        await tx.product.updateMany({
          where: { categoryId: id },
          data: { categoryId: fallback.id }
        });
      }

      await tx.category.delete({ where: { id } });
    });

    res.json({ message: 'Category deleted successfully.' });
  } catch (error) {
    res.status(400).json({ error: error.message || 'Failed to delete category.' });
  }
});

module.exports = router;
