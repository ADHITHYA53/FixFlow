const jwt = require("jsonwebtoken");
const User = require("../models/User");
const {
  isEmailVerificationRequired,
  isEmailConfigured,
  createConfigurationError,
  getVerificationExpiryMinutes,
  sendVerificationEmail,
} = require("../utils/emailService");

/**
 * Generates a signed JWT containing the user's ID and role.
 */
const generateToken = (user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 32) {
    throw new Error(
      "JWT_SECRET must be configured and at least 32 characters long"
    );
  }

  return jwt.sign({ id: user._id, role: user.role }, secret, {
    algorithm: "HS256",
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

/**
 * Validates shared account creation inputs (name, email, password)
 * and prevents non-string payloads, whitespace-only passwords, or oversized bcrypt inputs.
 */
const validateAccountInput = ({ name, email, password }) => {
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    return "Name, email, and password are required as valid text";
  }

  if (!name.trim() || !email.trim()) {
    return "Name and email cannot be empty";
  }

  if (password.length < 6 || !/\S/.test(password)) {
    return "Password must be at least 6 non-whitespace characters long";
  }

  if (password.length > 72) {
    return "Password cannot exceed 72 characters";
  }

  return null;
};

/**
 * Formats user data safely for API responses (never includes password or verification hash).
 */
const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isEmailVerified: Boolean(user.isEmailVerified),
  createdAt: user.createdAt,
});

/**
 * Shared helper that creates an unverified account, generates a hashed verification
 * token, sends the verification email, and rolls back creation if email delivery fails.
 */
const createUnverifiedAccountAndSendEmail = async ({
  name,
  email,
  password,
  role,
}) => {
  if (!isEmailConfigured()) {
    throw createConfigurationError();
  }

  const expiryMinutes = getVerificationExpiryMinutes();
  const user = new User({
    name,
    email,
    password,
    role,
    isEmailVerified: false,
  });

  const rawToken = user.createEmailVerificationToken(expiryMinutes);
  await user.save();

  try {
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      token: rawToken,
      role: user.role,
    });
  } catch (emailErr) {
    // Roll back unverified user creation if the email provider fails to send
    await User.deleteOne({ _id: user._id });
    const err = new Error(
      `Unable to send verification email: ${emailErr.message}`
    );
    err.statusCode = emailErr.statusCode || 502;
    throw err;
  }

  return user;
};

/**
 * @desc    Register a new standard user account (requires email verification)
 * @route   POST /api/auth/register
 * @access  Public (restricted strictly to role: "user")
 */
const register = async (req, res) => {
  const { name, email, password, role } = req.body;

  // Block privilege escalation: public registration may only create "user" accounts
  if (role !== undefined && role !== "user") {
    return res.status(403).json({
      success: false,
      message:
        "Public registration is restricted to standard user accounts. Admin and technician accounts must be created by an authorized administrator.",
    });
  }

  const validationError = validateAccountInput({ name, email, password });
  if (validationError) {
    return res.status(400).json({
      success: false,
      message: validationError,
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: "An account with this email already exists",
    });
  }

  if (!isEmailVerificationRequired()) {
    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: "user",
      isEmailVerified: true,
    });

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      requiresVerification: false,
      message: "Registration successful.",
      token,
      user: sanitizeUser(user),
    });
  }

  const user = await createUnverifiedAccountAndSendEmail({
    name,
    email: normalizedEmail,
    password,
    role: "user",
  });

  return res.status(201).json({
    success: true,
    requiresVerification: true,
    message:
      "Registration successful. Please check your email and click the verification link before signing in.",
    user: sanitizeUser(user),
  });
};

/**
 * @desc    Verify a user's email address using a one-time token
 * @route   GET /api/auth/verify-email?token=... | POST /api/auth/verify-email
 * @access  Public
 */
const verifyEmail = async (req, res) => {
  const rawToken =
    typeof req.body?.token === "string"
      ? req.body.token
      : typeof req.query?.token === "string"
        ? req.query.token
        : "";

  const trimmedToken = rawToken.trim();
  if (!trimmedToken) {
    return res.status(400).json({
      success: false,
      message: "Verification token is required",
    });
  }

  const tokenHash = User.hashVerificationToken(trimmedToken);
  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
  }).select("+emailVerificationTokenHash +emailVerificationExpires");

  if (!user) {
    return res.status(400).json({
      success: false,
      message: "Invalid or already used verification token",
    });
  }

  if (
    !user.emailVerificationExpires ||
    user.emailVerificationExpires.getTime() <= Date.now()
  ) {
    return res.status(400).json({
      success: false,
      code: "TOKEN_EXPIRED",
      message:
        "Verification token has expired. Please request a new verification email.",
    });
  }

  user.isEmailVerified = true;
  user.emailVerificationTokenHash = null;
  user.emailVerificationExpires = null;
  await user.save();

  return res.status(200).json({
    success: true,
    message: "Email verified successfully. You can now sign in.",
  });
};

/**
 * @desc    Resend verification email for an unverified account
 * @route   POST /api/auth/resend-verification
 * @access  Public
 */
const resendVerification = async (req, res) => {
  if (!isEmailVerificationRequired()) {
    return res.status(200).json({
      success: true,
      verificationDisabled: true,
      message:
        "Email verification is currently disabled. You can sign in directly.",
    });
  }

  const { email } = req.body;

  if (typeof email !== "string" || !email.trim()) {
    return res.status(400).json({
      success: false,
      message: "A valid email address is required",
    });
  }

  if (!isEmailConfigured()) {
    throw createConfigurationError();
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select(
    "+emailVerificationTokenHash +emailVerificationExpires"
  );

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "No account found with this email address",
    });
  }

  if (user.isEmailVerified) {
    return res.status(400).json({
      success: false,
      message: "This email address is already verified. Please sign in.",
    });
  }

  const prevHash = user.emailVerificationTokenHash;
  const prevExpires = user.emailVerificationExpires;

  const expiryMinutes = getVerificationExpiryMinutes();
  const rawToken = user.createEmailVerificationToken(expiryMinutes);
  await user.save();

  try {
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      token: rawToken,
      role: user.role,
    });
  } catch (emailErr) {
    // Restore previous token state if delivery fails
    user.emailVerificationTokenHash = prevHash;
    user.emailVerificationExpires = prevExpires;
    await user.save();
    const err = new Error(
      `Unable to send verification email: ${emailErr.message}`
    );
    err.statusCode = emailErr.statusCode || 502;
    throw err;
  }

  return res.status(200).json({
    success: true,
    message:
      "A new verification email has been sent. Please check your inbox.",
  });
};

/**
 * @desc    Authenticate verified user & issue JWT token
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = async (req, res) => {
  const { email, password } = req.body;

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    return res.status(400).json({
      success: false,
      message: "Valid email and password are required",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select(
    "+password"
  );

  if (!user) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
  }

  if (isEmailVerificationRequired() && !user.isEmailVerified) {
    return res.status(403).json({
      success: false,
      code: "EMAIL_NOT_VERIFIED",
      message:
        "Please verify your email address before signing in. Check your inbox or request a new verification email.",
    });
  }

  const token = generateToken(user);

  return res.status(200).json({
    success: true,
    message: "Login successful",
    token,
    user: sanitizeUser(user),
  });
};

/**
 * @desc    Get currently authenticated user's profile
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
};

/**
 * @desc    Create a new technician account (Admin only, requires email verification)
 * @route   POST /api/auth/technicians
 * @access  Private (Admin)
 */
const createTechnician = async (req, res) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Access denied: requires admin role",
    });
  }

  const { name, email, password } = req.body;

  const validationError = validateAccountInput({ name, email, password });
  if (validationError) {
    return res.status(400).json({
      success: false,
      message: validationError,
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: "An account with this email already exists",
    });
  }

  if (!isEmailVerificationRequired()) {
    const technician = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: "technician",
      isEmailVerified: true,
    });

    return res.status(201).json({
      success: true,
      requiresVerification: false,
      message: "Technician account created successfully.",
      technician: sanitizeUser(technician),
    });
  }

  const technician = await createUnverifiedAccountAndSendEmail({
    name,
    email: normalizedEmail,
    password,
    role: "technician",
  });

  return res.status(201).json({
    success: true,
    requiresVerification: true,
    message:
      "Technician account created. A verification email has been sent; the technician must verify their email before signing in.",
    technician: sanitizeUser(technician),
  });
};

/**
 * @desc    List all registered technician accounts (Admin only)
 * @route   GET /api/auth/technicians
 * @access  Private (Admin)
 */
const getTechnicians = async (req, res) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Access denied: requires admin role",
    });
  }

  const technicians = await User.find({ role: "technician" })
    .select("-password")
    .sort({ name: 1 });

  return res.status(200).json({
    success: true,
    count: technicians.length,
    technicians: technicians.map(sanitizeUser),
  });
};

module.exports = {
  register,
  verifyEmail,
  resendVerification,
  login,
  getMe,
  createTechnician,
  getTechnicians,
};
