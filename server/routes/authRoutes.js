const express = require("express");
const {
  register,
  verifyEmail,
  resendVerification,
  login,
  getMe,
  createTechnician,
  getTechnicians,
} = require("../controllers/authController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Public authentication & email verification endpoints
router.post("/register", register);
router.get("/verify-email", verifyEmail);
router.post("/verify-email", verifyEmail);
router.post("/resend-verification", resendVerification);
router.post("/login", login);

// Authenticated user profile endpoint
router.get("/me", protect, getMe);

// Admin-only technician management endpoints
router.get("/technicians", protect, authorize("admin"), getTechnicians);
router.post("/technicians", protect, authorize("admin"), createTechnician);

module.exports = router;
