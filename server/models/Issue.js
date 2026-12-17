const mongoose = require("mongoose");

const ISSUE_CATEGORIES = [
  "Electrical",
  "Plumbing",
  "Equipment",
  "Furniture",
  "Network",
  "Other",
];

const ISSUE_PRIORITIES = ["Low", "Medium", "High"];

const ISSUE_STATUSES = ["Pending", "Assigned", "In Progress", "Resolved"];

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Issue title is required"],
      trim: true,
      minlength: [3, "Title must be at least 3 characters long"],
      maxlength: [120, "Title cannot exceed 120 characters"],
    },
    description: {
      type: String,
      required: [true, "Issue description is required"],
      trim: true,
      minlength: [10, "Description must be at least 10 characters long"],
      maxlength: [2000, "Description cannot exceed 2000 characters"],
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      enum: {
        values: ISSUE_CATEGORIES,
        message: "Invalid issue category",
      },
    },
    priority: {
      type: String,
      required: true,
      enum: {
        values: ISSUE_PRIORITIES,
        message: "Priority must be Low, Medium, or High",
      },
      default: "Medium",
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ISSUE_STATUSES,
        message: "Status must be Pending, Assigned, In Progress, or Resolved",
      },
      default: "Pending",
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Reporter reference is required"],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: [1500, "Resolution notes cannot exceed 1500 characters"],
      default: "",
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound indexes for the main dashboard queries
issueSchema.index({ reportedBy: 1, createdAt: -1 });
issueSchema.index({ assignedTo: 1, status: 1, createdAt: -1 });
issueSchema.index({ status: 1, priority: 1, createdAt: -1 });

const Issue = mongoose.model("Issue", issueSchema);
Issue.CATEGORIES = ISSUE_CATEGORIES;
Issue.PRIORITIES = ISSUE_PRIORITIES;
Issue.STATUSES = ISSUE_STATUSES;

module.exports = Issue;
