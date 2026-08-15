import express from 'express';
import ForumPost from '../models/ForumPost.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Get all forum posts
router.get('/', async (req, res) => {
  try {
    const { tag } = req.query;
    let query = {};
    
    if (tag) {
      query.tag = tag;
    }

    const posts = await ForumPost.find(query)
      .populate('author', 'fullName avatar email role')
      .populate('replies.author', 'fullName avatar email')
      .sort({ createdAt: -1 });
    
    res.json(posts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get forum post by ID
router.get('/:id', async (req, res) => {
  try {
    const post = await ForumPost.findById(req.params.id)
      .populate('author', 'fullName avatar email role')
      .populate('replies.author', 'fullName avatar email')
      .populate('upvoters', 'fullName avatar');
    
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    res.json(post);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create forum post
router.post('/', authenticate, async (req, res) => {
  try {
    const { title, tag, content } = req.body;

    if (!title || !content) {
      return res.status(400).json({ message: 'Title and content are required' });
    }

    const post = new ForumPost({
      title,
      tag: tag || 'Discussion',
      content,
      author: req.userId,
    });

    await post.save();
    await post.populate('author', 'fullName avatar email role');

    // Award points for creating a post
    const user = await User.findById(req.userId);
    if (user) {
      user.points = (user.points || 0) + 5;
      await user.save();
    }

    res.status(201).json({
      message: 'Post created successfully',
      post,
      pointsAwarded: 5,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update forum post
router.put('/:id', authenticate, async (req, res) => {
  try {
    const post = await ForumPost.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    if (post.author.toString() !== req.userId) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    const { title, content, tag } = req.body;
    
    if (title) post.title = title;
    if (content) post.content = content;
    if (tag) post.tag = tag;

    await post.save();
    await post.populate('author', 'fullName avatar email role');

    res.json({
      message: 'Post updated successfully',
      post,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete forum post
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const post = await ForumPost.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const user = await User.findById(req.userId);
    if (post.author.toString() !== req.userId && user.role !== 'president') {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    await ForumPost.findByIdAndDelete(req.params.id);

    res.json({ message: 'Post deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Upvote post
router.post('/:id/upvote', authenticate, async (req, res) => {
  try {
    const post = await ForumPost.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const upvoterIndex = post.upvoters.findIndex(id => id.toString() === req.userId);
    
    if (upvoterIndex > -1) {
      // Remove upvote
      post.upvoters.splice(upvoterIndex, 1);
      post.upvotes = Math.max(0, post.upvotes - 1);
      
      // Remove point from post author (if not self)
      if (post.author.toString() !== req.userId) {
        const postAuthor = await User.findById(post.author);
        if (postAuthor) {
          postAuthor.points = Math.max(0, (postAuthor.points || 0) - 1);
          await postAuthor.save();
        }
      }
    } else {
      // Add upvote
      post.upvoters.push(req.userId);
      post.upvotes += 1;
      
      // Award point to post author (if not self-upvoting)
      if (post.author.toString() !== req.userId) {
        const postAuthor = await User.findById(post.author);
        if (postAuthor) {
          postAuthor.points = (postAuthor.points || 0) + 1;
          await postAuthor.save();
        }
      }
    }

    await post.save();

    res.json({
      message: upvoterIndex > -1 ? 'Upvote removed' : 'Upvote added',
      post: await post.populate('author', 'fullName avatar email role'),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Add reply to post
router.post('/:id/reply', authenticate, async (req, res) => {
  try {
    const { content } = req.body;
    const post = await ForumPost.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    if (!content) {
      return res.status(400).json({ message: 'Reply content is required' });
    }

    const reply = {
      author: req.userId,
      content,
      createdAt: new Date(),
    };

    post.replies.push(reply);
    await post.save();

    // Award points for replying
    const user = await User.findById(req.userId);
    if (user) {
      user.points = (user.points || 0) + 2;
      await user.save();
    }

    // Create notification for post author
    if (post.author.toString() !== req.userId) {
      const notification = new Notification({
        recipientId: post.author,
        type: 'reply',
        title: 'New Reply',
        message: `${user.fullName} replied to your post: "${post.title}"`,
        relatedUserId: req.userId,
        relatedId: post._id,
      });
      await notification.save();
    }

    await post.populate('author', 'fullName avatar email role');
    await post.populate('replies.author', 'fullName avatar email');

    res.status(201).json({
      message: 'Reply added successfully',
      post,
      pointsAwarded: 2,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
