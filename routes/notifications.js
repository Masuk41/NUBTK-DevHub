import express from 'express';
import Notification from '../models/Notification.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Get all notifications for user
router.get('/', authenticate, async (req, res) => {
  try {
    const notifications = await Notification.find({ recipientId: req.userId })
      .populate('relatedUserId', 'fullName avatar')
      .sort({ createdAt: -1 });
    
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get unread notifications
router.get('/unread', authenticate, async (req, res) => {
  try {
    const notifications = await Notification.find({ 
      recipientId: req.userId,
      isRead: false,
    })
      .populate('relatedUserId', 'fullName avatar')
      .sort({ createdAt: -1 });
    
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Mark notification as read
router.put('/:id/read', authenticate, async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    if (notification.recipientId.toString() !== req.userId) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    notification.isRead = true;
    await notification.save();

    res.json({
      message: 'Notification marked as read',
      notification,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete notification
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    if (notification.recipientId.toString() !== req.userId) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    await Notification.findByIdAndDelete(req.params.id);

    res.json({ message: 'Notification deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create notification (admin/system only)
router.post('/', authenticate, async (req, res) => {
  try {
    const { recipientId, type, title, message, relatedUserId, relatedId } = req.body;

    if (!recipientId || !type || !title || !message) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const notification = new Notification({
      recipientId,
      type,
      title,
      message,
      relatedUserId,
      relatedId,
    });

    await notification.save();

    res.status(201).json({
      message: 'Notification created',
      notification: await notification.populate('relatedUserId', 'fullName avatar'),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
