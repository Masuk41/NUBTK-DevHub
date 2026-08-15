import express from 'express';
import Club from '../models/Club.js';
import User from '../models/User.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Create club
router.post('/', authenticate, async (req, res) => {
  try {
    const { name, description, category, image } = req.body;

    if (!name || !category) {
      return res.status(400).json({ message: 'Name and category are required' });
    }

    const club = new Club({
      name,
      description,
      category,
      image,
      owner: req.userId,
      members: [req.userId],
    });

    await club.save();

    // Add club to user's clubs
    await User.findByIdAndUpdate(req.userId, { $push: { clubs: club._id } });

    const populatedClub = await club.populate('owner members');
    res.status(201).json(populatedClub);
  } catch (error) {
    console.error('Create club error:', error);
    res.status(500).json({ message: error.message });
  }
});

// Get all clubs
router.get('/', async (req, res) => {
  try {
    const { category, search } = req.query;
    let query = { isActive: true };

    if (category) {
      query.category = category;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const clubs = await Club.find(query)
      .populate('owner', 'username fullName avatar')
      .populate('members', 'username fullName avatar')
      .limit(50);

    res.json(clubs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get club by ID
router.get('/:id', async (req, res) => {
  try {
    const club = await Club.findById(req.params.id)
      .populate('owner', 'username fullName avatar email')
      .populate('members', 'username fullName avatar');

    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    res.json(club);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Join club
router.post('/:id/join', authenticate, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    if (club.members.includes(req.userId)) {
      return res.status(400).json({ message: 'Already a member' });
    }

    club.members.push(req.userId);
    club.memberCount = club.members.length;
    await club.save();

    await User.findByIdAndUpdate(req.userId, { $push: { clubs: club._id } });

    const populatedClub = await club.populate('owner members');
    res.json(populatedClub);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Leave club
router.post('/:id/leave', authenticate, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    club.members = club.members.filter(id => id.toString() !== req.userId);
    club.memberCount = club.members.length;
    await club.save();

    await User.findByIdAndUpdate(req.userId, { $pull: { clubs: club._id } });

    const populatedClub = await club.populate('owner members');
    res.json(populatedClub);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update club (owner only)
router.put('/:id', authenticate, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    if (club.owner.toString() !== req.userId) {
      return res.status(403).json({ message: 'Only owner can update club' });
    }

    const { name, description, category, image } = req.body;
    if (name) club.name = name;
    if (description) club.description = description;
    if (category) club.category = category;
    if (image) club.image = image;

    await club.save();
    const populatedClub = await club.populate('owner members');
    res.json(populatedClub);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete club (owner only)
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    if (club.owner.toString() !== req.userId) {
      return res.status(403).json({ message: 'Only owner can delete club' });
    }

    await Club.findByIdAndDelete(req.params.id);
    await User.updateMany({}, { $pull: { clubs: req.params.id } });

    res.json({ message: 'Club deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
