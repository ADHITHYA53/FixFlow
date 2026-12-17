const crypto = require("crypto");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const USER_ROLES = ["user", "technician", "admin"];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters long"],
      maxlength: [80, "Name cannot exceed 80 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please provide a valid email address",
      ],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters long"],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: "Role must be user, technician, or admin",
      },
      default: "user",
      required: true,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    emailVerificationExpires: {
      type: Date,
      select: false,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.emailVerificationTokenHash;
        delete ret.emailVerificationExpires;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Index for quickly listing technicians during admin issue assignment
userSchema.index({ role: 1 });
userSchema.index({ emailVerificationTokenHash: 1 }, { sparse: true });

// Hash password automatically before saving when it is created or modified
userSchema.pre("save", async function () {
  if (!this.isModified("password")) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

/**
 * Compare a plain-text password attempt against the stored bcrypt hash.
 */
userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

/**
 * Generates a cryptographically secure email verification token, stores only
 * its SHA-256 hash and expiration on the user document, and returns the raw token.
 */
userSchema.methods.createEmailVerificationToken = function (
  expiresMinutes = 30
) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  this.emailVerificationTokenHash = User.hashVerificationToken(rawToken);
  this.emailVerificationExpires = new Date(
    Date.now() + expiresMinutes * 60 * 1000
  );
  return rawToken;
};

userSchema.statics.hashVerificationToken = function (rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
};

const User = mongoose.model("User", userSchema);
User.ROLES = USER_ROLES;

module.exports = User;
