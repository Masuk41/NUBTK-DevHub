import express from 'express';
import Announcement from '../models/Announcement.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Get all announcements
router.get('/', async (req, res) => {
  try {
    const announcements = await Announcement.find()
      .populate('author', 'fullName avatar email role')
      .sort({ createdAt: -1 });
    
    res.json(announcements);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get announcement by ID
router.get('/:id', async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id)
      .populate('author', 'fullName avatar email');
    
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }

    res.json(announcement);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create announcement (president only)
router.post('/', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    
    if (user.role !== 'president') {
      return res.status(403).json({ message: 'Only president can create announcements' });
    }

    const { title, body, priority } = req.body;

    if (!title || !body) {
      return res.status(400).json({ message: 'Title and body are required' });
    }

    const announcement = new Announcement({
      title,
      body,
      priority: priority || 'Normal',
      author: req.userId,
    });

    await announcement.save();

    // Create notification for all users
    const allUsers = await User.find({ _id: { $ne: req.userId } });
    const notifications = allUsers.map(u => ({
      recipientId: u._id,
      type: 'announcement',
      title: 'New Announcement',
      message: title,
      relatedId: announcement._id,
    }));

    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
    }

    res.status(201).json({
      message: 'Announcement created successfully',
      announcement: await announcement.populate('author', 'fullName avatar'),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update announcement
router.put('/:id', authenticate, async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id);
    
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }

    const user = await User.findById(req.userId);
    if (announcement.author.toString() !== req.userId && user.role !== 'president') {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    const { title, body, priority } = req.body;
    
    if (title) announcement.title = title;
    if (body) announcement.body = body;
    if (priority) announcement.priority = priority;

    await announcement.save();

    res.json({
      message: 'Announcement updated successfully',
      announcement: await announcement.populate('author', 'fullName avatar'),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete announcement
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id);
    
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }

    const user = await User.findById(req.userId);
    if (announcement.author.toString() !== req.userId && user.role !== 'president') {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    await Announcement.findByIdAndDelete(req.params.id);

    res.json({ message: 'Announcement deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
