import express from 'express';
import Project from '../models/Project.js';
import User from '../models/User.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Get all projects
router.get('/', async (req, res) => {
  try {
    const projects = await Project.find()
      .populate('createdBy', 'fullName avatar email')
      .populate('team', 'fullName avatar email')
      .sort({ createdAt: -1 });
    
    res.json(projects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get project by ID
router.get('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('createdBy', 'fullName avatar email')
      .populate('team', 'fullName avatar email');
    
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    res.json(project);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create project
router.post('/', authenticate, async (req, res) => {
  try {
    const { title, description, techStack, tech, github, demo, status } = req.body;

    if (!title) {
      return res.status(400).json({ message: 'Title is required' });
    }

    const project = new Project({
      title,
      description,
      techStack: techStack || tech || [],
      github,
      demo,
      status: status || 'Planning',
      createdBy: req.userId,
      team: [req.userId],
    });

    await project.save();

    // Award points for creating a project
    const user = await User.findById(req.userId);
    if (user) {
      user.points = (user.points || 0) + 15;
      user.projectsDone = (user.projectsDone || 0) + 1;
      await user.save();
    }

    res.status(201).json({
      message: 'Project created successfully',
      project: await project.populate('createdBy', 'fullName avatar'),
      pointsAwarded: 15,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update project
router.put('/:id', authenticate, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Only creator or president can update
    const user = await User.findById(req.userId);
    if (project.createdBy.toString() !== req.userId && user?.role !== 'president') {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    const { title, description, techStack, tech, github, demo, status, team } = req.body;

    if (title) project.title = title;
    if (description !== undefined) project.description = description;
    if (techStack || tech) project.techStack = techStack || tech;
    if (github) project.github = github;
    if (demo) project.demo = demo;
    if (status) project.status = status;
    if (team) project.team = team;

    await project.save();

    res.json({
      message: 'Project updated successfully',
      project: await project.populate('createdBy', 'fullName avatar'),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete project
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const user = await User.findById(req.userId);
    if (project.createdBy.toString() !== req.userId && user?.role !== 'president') {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    await Project.findByIdAndDelete(req.params.id);

    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Vote on project
router.post('/:id/vote', authenticate, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // One vote per user, clicking again removes it
    const voterIndex = project.voters.findIndex(
      (id) => id.toString() === req.userId,
    );

    if (voterIndex > -1) {
      project.voters.splice(voterIndex, 1);
      project.votes = Math.max(0, project.votes - 1);
    } else {
      project.voters.push(req.userId);
      project.votes += 1;
    }

    await project.save();

    res.json({
      message: voterIndex > -1 ? 'Vote removed' : 'Vote added',
      project: await project.populate('createdBy', 'fullName avatar'),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Add team member
router.post('/:id/team', authenticate, async (req, res) => {
  try {
    const { userId } = req.body;
    const project = await Project.findById(req.params.id);
    
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    if (project.createdBy.toString() !== req.userId) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    let pointsAwarded = 0;
    if (!project.team.includes(userId)) {
      project.team.push(userId);
      await project.save();
      
      // Award points to new team member
      const newMember = await User.findById(userId);
      if (newMember) {
        newMember.points = (newMember.points || 0) + 5;
        newMember.projectsDone = (newMember.projectsDone || 0) + 1;
        await newMember.save();
        pointsAwarded = 5;
      }
    }

    res.json({
      message: 'Team member added',
      project: await project.populate('team', 'fullName avatar'),
      pointsAwarded,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Join project (self)
router.post('/:id/join', authenticate, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const isAlreadyMember = project.team.some(id => id.toString() === req.userId);
    
    if (isAlreadyMember) {
      return res.status(400).json({ message: 'Already a team member' });
    }

    project.team.push(req.userId);
    await project.save();
    
    // Award points for joining a project
    const user = await User.findById(req.userId);
    if (user) {
      user.points = (user.points || 0) + 5;
      user.projectsDone = (user.projectsDone || 0) + 1;
      await user.save();
    }

    res.json({
      message: 'Joined project successfully',
      project: await project.populate('team', 'fullName avatar'),
      pointsAwarded: 5,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
