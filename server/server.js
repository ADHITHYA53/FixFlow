const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const issueRoutes = require("./routes/issueRoutes");
const { getDashboardStats } = require("./controllers/issueController");
const { protect, authorize } = require("./middleware/authMiddleware");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");

dotenv.config();

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  })
);

app.use(express.json());

// Health-check endpoint (preserved and enriched with live DB state)
app.get("/api/health", (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(200).json({
    success: true,
    message: "FixFlow backend is running successfully!",
    database: dbReady ? "connected" : "disconnected",
  });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/issues", issueRoutes);
app.get("/api/dashboard/stats", protect, authorize("admin"), getDashboardStats);

// 404 and centralized error middleware
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

/**
 * Connect to MongoDB Atlas first, then start listening for HTTP requests.
 */
const startServer = async () => {
  try {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret || jwtSecret.trim().length < 32) {
      throw new Error(
        "JWT_SECRET must be configured and at least 32 characters long."
      );
    }

    await connectDB();
    app.listen(PORT, () => {
      console.log(`FixFlow server running on port ${PORT}`);
    });
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
