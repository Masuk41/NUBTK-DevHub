import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Mentor from '../models/Mentor.js';
import MentorRequest from '../models/MentorRequest.js';
import Notification from '../models/Notification.js';
import { authenticate } from '../middleware/auth.js';



const router = express.Router();

// Get all users
router.get('/', async (req, res) => {
  try {
    const users = await User.find().select('-password').limit(200);
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get leaderboard (users sorted by points)
router.get('/leaderboard', async (req, res) => {
  try {
    const users = await User.find({ isActive: true })
      .select('fullName username avatar role points eventsAttended projectsDone badges')
      .sort({ points: -1 })
      .limit(50);
    
    const leaderboard = users.map((user, index) => ({
      rank: index + 1,
      _id: user._id,
      name: user.fullName || user.username,
      avatar: user.avatar,
      role: user.role,
      points: user.points || 0,
      eventsAttended: user.eventsAttended || 0,
      projectsDone: user.projectsDone || 0,
      badges: user.badges || [],
    }));
    
    res.json(leaderboard);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get users by role
router.get('/role/:role', async (req, res) => {
  try {
    const validRoles = ['member', 'president', 'mentor', 'alumni'];
    if (!validRoles.includes(req.params.role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
    
    const users = await User.find({ role: req.params.role }).select('-password');
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get all mentors
router.get('/mentors/all', async (req, res) => {
  try {
    const mentors = await User.find({ role: 'mentor' }).select('-password');
    const mentorDetails = await Promise.all(
      mentors.map(async (mentor) => {
        const mentorProfile = await Mentor.findOne({ userId: mentor._id }).populate('currentMentees', 'fullName avatar');
        return {
          ...mentor.toObject(),
          mentorProfile: mentorProfile || {},
        };
      })
    );
    res.json(mentorDetails);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get current user
router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.userId).populate('clubs');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user.toJSON());
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get user by ID
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password').populate('clubs');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Register
router.post('/register', async (req, res) => {
  try {
    const { username, email, password, fullName, role } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Public registration can only create member/mentor accounts;
    // president and alumni roles are assigned by the president afterwards
    const allowedRoles = ['member', 'mentor'];
    const safeRole = allowedRoles.includes(role) ? role : 'member';

    const user = new User({
      username,
      email,
      password,
      fullName: fullName || username,
      role: safeRole,
      status: 'Active',
      points: 0,
      eventsAttended: 0,
      projectsDone: 0,
      isActive: true,
    });

    await user.save();

    // Create mentor profile if role is mentor
    if (role === 'mentor') {
      const mentor = new Mentor({
        userId: user._id,
      });
      await mentor.save();
    }

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'your-secret-key', {
      expiresIn: '7d',
    });

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: error.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Missing email or password' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'your-secret-key', {
      expiresIn: '7d',
    });

    res.json({
      message: 'Logged in successfully',
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: error.message });
  }
});



// Update user profile
router.put('/:id', authenticate, async (req, res) => {
  try {
    const requester = await User.findById(req.userId);
    const isPresident = requester?.role === 'president';
    if (req.userId !== req.params.id && !isPresident) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    const { fullName, avatar, bio, skills, color, status, role } = req.body;

    // Only the president can change roles and statuses
    if ((role || status) && !isPresident) {
      return res
        .status(403)
        .json({ message: 'Only the president can change roles and statuses' });
    }

    const updateData = {};

    if (fullName) updateData.fullName = fullName;
    if (avatar) updateData.avatar = avatar;
    if (bio) updateData.bio = bio;
    if (skills) updateData.skills = skills;
    if (color) updateData.color = color;
    if (status) updateData.status = status;
    if (role) updateData.role = role;

    const user = await User.findByIdAndUpdate(req.params.id, updateData, { new: true });

    if (role === 'mentor') {
      const existingMentor = await Mentor.findOne({ userId: user._id });
      if (!existingMentor) {
        const mentor = new Mentor({ userId: user._id });
        await mentor.save();
      }
    } else if (role) {
      // Role changed away from mentor: remove mentor profile and its pending requests
      const existingMentor = await Mentor.findOne({ userId: user._id });
      if (existingMentor) {
        await MentorRequest.deleteMany({ mentorId: existingMentor._id });
        await Mentor.deleteOne({ _id: existingMentor._id });
      }
    }
    res.json(user.toJSON());
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
