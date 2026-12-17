const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { isEmailVerificationRequired } = require("../utils/emailService");

/**
 * Verifies the Bearer JWT in the Authorization header and attaches
 * the authenticated user document (without password) to req.user.
 */
const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Not authorized: missing or invalid Authorization header",
    });
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Not authorized: token not provided",
    });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({
      success: false,
      message: "Server authentication secret is not configured",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    if (!decoded || !decoded.id) {
      return res.status(401).json({
        success: false,
        message: "Not authorized: invalid token payload",
      });
    }

    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Not authorized: user account no longer exists",
      });
    }

    if (isEmailVerificationRequired() && !user.isEmailVerified) {
      return res.status(403).json({
        success: false,
        code: "EMAIL_NOT_VERIFIED",
        message: "Please verify your email address before accessing FixFlow.",
      });
    }

    req.user = user;
    return next();
  } catch (_error) {
    return res.status(401).json({
      success: false,
      message: "Not authorized: invalid or expired token",
    });
  }
};

/**
 * Role-based authorization middleware factory.
 * Restricts route access to users whose role is in allowedRoles.
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Not authorized: authentication required",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied: requires ${allowedRoles.join(" or ")} role`,
      });
    }

    return next();
  };
};

module.exports = { protect, authorize };