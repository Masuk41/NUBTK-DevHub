import express from 'express';
import Resource from '../models/Resource.js';
import ResourceCategory from '../models/ResourceCategory.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

const DEFAULT_CATEGORIES = ['html', 'css', 'js', 'react'];

// Get all categories (seeds defaults on first use)
router.get('/categories', async (req, res) => {
  try {
    let categories = await ResourceCategory.find().sort({ name: 1 });

    if (categories.length === 0) {
      await ResourceCategory.insertMany(
        DEFAULT_CATEGORIES.map((name) => ({ name }))
      );
      categories = await ResourceCategory.find().sort({ name: 1 });
    }

    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Add a category (admin/president only)
router.post(
  '/categories',
  authenticate,
  authorize(['president']),
  async (req, res) => {
    try {
      const { name } = req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ message: 'Category name is required' });
      }

      const existing = await ResourceCategory.findOne({
        name: name.trim().toLowerCase(),
      });
      if (existing) {
        return res.status(400).json({ message: 'Category already exists' });
      }

      const category = new ResourceCategory({
        name: name.trim(),
        createdBy: req.userId,
      });
      await category.save();

      res.status(201).json(category);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

// Delete a category (admin/president only)
router.delete(
  '/categories/:id',
  authenticate,
  authorize(['president']),
  async (req, res) => {
    try {
      const category = await ResourceCategory.findByIdAndDelete(req.params.id);
      if (!category) {
        return res.status(404).json({ message: 'Category not found' });
      }
      res.json({ message: 'Category deleted' });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

// Get all resources (optional ?category= and ?search= filters)
router.get('/', async (req, res) => {
  try {
    const { category, search } = req.query;
    const query = {};

    if (category && category !== 'All') {
      query.category = category.toLowerCase();
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ title: regex }, { description: regex }, { category: regex }];
    }

    const resources = await Resource.find(query)
      .populate('createdBy', 'fullName')
      .sort({ createdAt: -1 });

    res.json(resources);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Add a resource (admin/president and mentors)
router.post(
  '/',
  authenticate,
  authorize(['president', 'mentor']),
  async (req, res) => {
    try {
      const { title, category, url, description } = req.body;

      if (!title || !category) {
        return res
          .status(400)
          .json({ message: 'Title and category are required' });
      }

      const resource = new Resource({
        title,
        category,
        url,
        description,
        createdBy: req.userId,
      });
      await resource.save();
      await resource.populate('createdBy', 'fullName');

      res.status(201).json(resource);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

// Delete a resource (president or the creator)
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    const isOwner = resource.createdBy?.toString() === req.userId;
    if (!isOwner && req.userRole !== 'president') {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    await Resource.findByIdAndDelete(req.params.id);
    res.json({ message: 'Resource deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
