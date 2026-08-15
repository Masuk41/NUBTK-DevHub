import express from "express";
import Event from "../models/Event.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

// Get all events
router.get("/", async (req, res) => {
  try {
    const events = await Event.find()
      .populate("createdBy", "fullName avatar email")
      .populate("attendees", "fullName avatar")
      .sort({ date: -1 });

    res.json(events);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get event by ID
router.get("/:id", async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate("createdBy", "fullName avatar email")
      .populate("attendees", "fullName avatar email");

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    res.json(event);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create event (president/mentor only)
router.post("/", authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.userId);

    // Only president and mentors can create events
    if (!["president", "mentor"].includes(user.role)) {
      return res
        .status(403)
        .json({ message: "Only president and mentors can create events" });
    }

    const { title, description, date, time, venue, color } = req.body;

    if (!title || !date) {
      return res.status(400).json({ message: "Title and date are required" });
    }

    const event = new Event({
      title,
      description,
      date: new Date(date),
      time,
      venue,
      color: color || "blue",
      createdBy: req.userId,
    });

    await event.save();

    // Create notification for all users
    const allUsers = await User.find({ _id: { $ne: req.userId } });
    const notifications = allUsers.map((user) => ({
      recipientId: user._id,
      type: "eventInvite",
      title: "New Event",
      message: `New event: ${title}`,
      relatedId: event._id,
    }));

    await Notification.insertMany(notifications);

    res.status(201).json({
      message: "Event created successfully",
      event: await event.populate("createdBy", "fullName avatar"),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update event
router.put("/:id", authenticate, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    // Only creator or president can update
    const user = await User.findById(req.userId);
    if (
      event.createdBy.toString() !== req.userId &&
      user.role !== "president"
    ) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    const { title, description, date, time, venue, color } = req.body;

    if (title) event.title = title;
    if (description !== undefined) event.description = description;
    if (date) event.date = new Date(date);
    if (time !== undefined) event.time = time;
    if (venue !== undefined) event.venue = venue;
    if (color) event.color = color;

    await event.save();

    res.json({
      message: "Event updated successfully",
      event: await event.populate("createdBy", "fullName avatar"),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete event
router.delete("/:id", authenticate, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const user = await User.findById(req.userId);
    if (
      event.createdBy.toString() !== req.userId &&
      user.role !== "president"
    ) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    await Event.findByIdAndDelete(req.params.id);

    res.json({ message: "Event deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// RSVP to event
router.post("/:id/rsvp", authenticate, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const attendeeIndex = event.attendees.findIndex(
      (id) => id.toString() === req.userId,
    );

    const user = await User.findById(req.userId);

    if (attendeeIndex > -1) {
      // Already attending, remove RSVP
      event.attendees.splice(attendeeIndex, 1);
      event.rsvpCount = Math.max(0, event.rsvpCount - 1);
      
      // Remove points for cancelling RSVP
      if (user) {
        user.points = Math.max(0, (user.points || 0) - 10);
        user.eventsAttended = Math.max(0, (user.eventsAttended || 0) - 1);
        await user.save();
      }
    } else {
      // Add RSVP
      event.attendees.push(req.userId);
      event.rsvpCount += 1;
      
      // Award points for RSVP
      if (user) {
        user.points = (user.points || 0) + 10;
        user.eventsAttended = (user.eventsAttended || 0) + 1;
        await user.save();
      }
    }

    await event.save();

    res.json({
      message: attendeeIndex > -1 ? "RSVP cancelled" : "RSVP added",
      event: await event.populate("createdBy", "fullName avatar"),
      pointsAwarded: attendeeIndex > -1 ? -10 : 10,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get event attendees
router.get("/:id/attendees", async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate(
      "attendees",
      "fullName avatar email",
    );

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    res.json(event.attendees);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
