import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";

import userRoutes from "./routes/users.js";
import mentorRoutes from "./routes/mentors.js";
import eventRoutes from "./routes/events.js";
import projectRoutes from "./routes/projects.js";
import forumRoutes from "./routes/forum.js";
import announcementRoutes from "./routes/announcements.js";
import notificationRoutes from "./routes/notifications.js";
import clubRoutes from "./routes/clubs.js";
import resourceRoutes from "./routes/resources.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MongoDB Connection
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("✓ MongoDB connected");
  })
  .catch((err) => {
    console.warn("⚠ MongoDB connection error:", err.message);
    console.warn(
      "Note: Server will run without database. Start MongoDB to use database features.",
    );
  });

// Routes
app.use("/api/users", userRoutes);
app.use("/api/mentors", mentorRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/forum", forumRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/clubs", clubRoutes);
app.use("/api/resources", resourceRoutes);

// Health check
app.get("/api/health", (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  const mongoUri = process.env.MONGODB_URI;

  res.json({
    status: "Server is running",

    mongodb: {
      connected: dbConnected,
      readyState: mongoose.connection.readyState,
      envLoaded: !!mongoUri,
      uri: mongoUri
        ? mongoUri.replace(/\/\/([^:]+):([^@]+)@/, "//$1:****@")
        : "MONGODB_URI is NOT available",
    },
  });
});
// Error handling
app.use((err, req, res, next) => {
  console.error(err);

  res.status(err.status || 500).json({
    message: err.message || "Internal server error",
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    message: "Route not found",
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`✓ Server running on http://localhost:${PORT}`);
  console.log(`✓ API available at http://localhost:${PORT}/api`);
});
