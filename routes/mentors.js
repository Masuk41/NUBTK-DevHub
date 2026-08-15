import express from "express";
import Mentor from "../models/Mentor.js";
import User from "../models/User.js";
import MentorRequest from "../models/MentorRequest.js";
import Notification from "../models/Notification.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

// Remove a mentor profile (admin/president only)
router.delete(
  "/:id",
  authenticate,
  authorize(["president"]),
  async (req, res) => {
    try {
      const mentor = await Mentor.findById(req.params.id);
      if (!mentor) {
        return res.status(404).json({ message: "Mentor not found" });
      }

      await MentorRequest.deleteMany({ mentorId: mentor._id });
      await Mentor.deleteOne({ _id: mentor._id });

      // Downgrade the user's role if they are still marked as mentor
      await User.updateOne(
        { _id: mentor.userId, role: "mentor" },
        { $set: { role: "member" } },
      );

      res.json({ message: "Mentor removed" });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },
);

// Get all mentors with their details
router.get("/", async (req, res) => {
  try {
    const mentors = await Mentor.find()
      .populate("userId", "fullName avatar email bio skills color")
      .populate("currentMentees", "fullName avatar");

    const mentorData = mentors.map((mentor) => ({
      id: mentor._id,
      ...mentor.toObject(),
      openSlots: mentor.maxMentees - (mentor.currentMentees?.length || 0),
    }));

    res.json(mentorData);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get requests sent by the current mentee
router.get("/requests/mentee", authenticate, async (req, res) => {
  try {
    const requests = await MentorRequest.find({ menteeId: req.userId })
      .populate({
        path: 'mentorId',
        populate: { path: 'userId', select: 'fullName avatar email' }
      })
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get specific mentor with full details
router.get("/:id", async (req, res) => {
  try {
    const mentor = await Mentor.findById(req.params.id)
      .populate("userId", "fullName avatar email bio skills color rating")
      .populate("currentMentees", "fullName avatar email");

    if (!mentor) {
      return res.status(404).json({ message: "Mentor not found" });
    }

    const openSlots = mentor.maxMentees - (mentor.currentMentees?.length || 0);
    res.json({
      id: mentor._id,
      ...mentor.toObject(),
      openSlots,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Send mentorship request
router.post("/:mentorId/request", authenticate, async (req, res) => {
  try {
    const { message } = req.body;
    const { mentorId } = req.params;

    // Check if mentor exists
    const mentor = await Mentor.findById(mentorId);
    if (!mentor) {
      return res.status(404).json({ message: "Mentor not found" });
    }

    // Check if already has pending request
    const existingRequest = await MentorRequest.findOne({
      menteeId: req.userId,
      mentorId,
      status: "pending",
    });

    if (existingRequest) {
      return res
        .status(400)
        .json({
          message: "You already have a pending request with this mentor",
        });
    }

    // Create mentor request
    const mentorRequest = new MentorRequest({
      menteeId: req.userId,
      mentorId,
      message,
    });

    await mentorRequest.save();

    // Create notification for mentor
    const mentee = await User.findById(req.userId);
    const notification = new Notification({
      recipientId: mentor.userId,
      type: "mentorRequest",
      title: "New Mentorship Request",
      message: `${mentee.fullName} requested mentorship from you`,
      relatedUserId: req.userId,
      relatedId: mentorRequest._id,
    });

    await notification.save();

    res.status(201).json({
      message: "Mentorship request sent",
      request: mentorRequest,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get requests for specific mentor
router.get("/:mentorId/requests", authenticate, async (req, res) => {
  try {
    const { mentorId } = req.params;

    // Verify the user is the mentor
    const mentor = await Mentor.findById(mentorId);
    if (!mentor || mentor.userId.toString() !== req.userId) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    const requests = await MentorRequest.find({ mentorId })
      .populate("menteeId", "fullName avatar email skills")
      .sort({ createdAt: -1 });

    res.json(requests);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Accept/Reject mentor request
router.put("/requests/:requestId", authenticate, async (req, res) => {
  try {
    const { status } = req.body;

    if (!["accepted", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const mentorRequest = await MentorRequest.findById(req.params.requestId);
    if (!mentorRequest) {
      return res.status(404).json({ message: "Request not found" });
    }

    if (mentorRequest.status !== "pending") {
      return res
        .status(400)
        .json({ message: "Request has already been responded to" });
    }

    // Verify user is the mentor
    const mentor = await Mentor.findById(mentorRequest.mentorId);
    if (!mentor || mentor.userId.toString() !== req.userId) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    if (status === "accepted") {
      // Add mentee to mentor's list (avoid duplicates)
      const alreadyMentee = mentor.currentMentees.some(
        (id) => id.toString() === mentorRequest.menteeId.toString(),
      );
      if (!alreadyMentee) {
        mentor.currentMentees.push(mentorRequest.menteeId);
        await mentor.save();
      }
    }

    mentorRequest.status = status;
    await mentorRequest.save();

    // Create notification for mentee
    const mentorUser = await User.findById(mentor.userId);
    const notification = new Notification({
      recipientId: mentorRequest.menteeId,
      type: "mentorRequest",
      title:
        status === "accepted" ? "Mentorship Accepted!" : "Mentorship Rejected",
      message:
        status === "accepted"
          ? `${mentorUser?.fullName || "Your mentor"} accepted your mentorship request`
          : "Your mentorship request was declined",
      relatedUserId: mentor.userId,
    });

    await notification.save();

    res.json({
      message: `Request ${status}`,
      request: mentorRequest,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get mentees for a mentor
router.get("/:mentorId/mentees", async (req, res) => {
  try {
    const mentor = await Mentor.findById(req.params.mentorId).populate(
      "currentMentees",
      "fullName avatar email skills",
    );

    if (!mentor) {
      return res.status(404).json({ message: "Mentor not found" });
    }

    res.json(mentor.currentMentees || []);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
