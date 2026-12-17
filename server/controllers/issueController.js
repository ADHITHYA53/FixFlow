const mongoose = require("mongoose");
const Issue = require("../models/Issue");
const User = require("../models/User");
const Message = require("../models/Message");

const ALLOWED_STATUS_TRANSITIONS = {
  Pending: ["Assigned"],
  Assigned: ["In Progress", "Resolved"],
  "In Progress": ["Resolved"],
  Resolved: [],
};

const POPULATE_FIELDS = [
  { path: "reportedBy", select: "name role" },
  { path: "assignedTo", select: "name role" },
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isValidObjectId = (id) =>
  typeof id === "string" && mongoose.Types.ObjectId.isValid(id);

/**
 * @desc    List issues scoped by user role (supports search & filters)
 * @route   GET /api/issues
 * @access  Private (User: own, Technician: assigned, Admin: all)
 */
const getIssues = async (req, res) => {
  const filter = {};

  // Enforce strict role-based data scoping on the backend
  if (req.user.role === "user") {
    filter.reportedBy = req.user._id;
  } else if (req.user.role === "technician") {
    filter.assignedTo = req.user._id;
  } else if (req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Access denied",
    });
  }

  const { status, priority, category, search } = req.query;

  if (status && status !== "All") {
    if (!Issue.STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status filter",
      });
    }
    filter.status = status;
  }

  if (priority && priority !== "All") {
    if (!Issue.PRIORITIES.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: "Invalid priority filter",
      });
    }
    filter.priority = priority;
  }

  if (category && category !== "All") {
    if (!Issue.CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category filter",
      });
    }
    filter.category = category;
  }

  if (typeof search === "string" && search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ title: pattern }, { description: pattern }];
  }

  const issues = await Issue.find(filter)
    .populate(POPULATE_FIELDS)
    .sort({ createdAt: -1 });

  return res.status(200).json({
    success: true,
    count: issues.length,
    issues,
  });
};

/**
 * @desc    Create a new maintenance issue
 * @route   POST /api/issues
 * @access  Private (User, Admin)
 */
const createIssue = async (req, res) => {
  const { title, description, category, priority } = req.body;

  if (
    typeof title !== "string" ||
    typeof description !== "string" ||
    typeof category !== "string"
  ) {
    return res.status(400).json({
      success: false,
      message: "Title, description, and category are required as valid text",
    });
  }

  if (!Issue.CATEGORIES.includes(category)) {
    return res.status(400).json({
      success: false,
      message: `Category must be one of: ${Issue.CATEGORIES.join(", ")}`,
    });
  }

  let issuePriority = "Medium";
  if (priority !== undefined) {
    if (typeof priority !== "string" || !Issue.PRIORITIES.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: `Priority must be one of: ${Issue.PRIORITIES.join(", ")}`,
      });
    }
    issuePriority = priority;
  }

  const issue = await Issue.create({
    title: title.trim(),
    description: description.trim(),
    category,
    priority: issuePriority,
    status: "Pending",
    reportedBy: req.user._id,
    assignedTo: null,
    resolutionNotes: "",
  });

  const populatedIssue = await Issue.findById(issue._id).populate(
    POPULATE_FIELDS
  );

  return res.status(201).json({
    success: true,
    message: "Issue reported successfully",
    issue: populatedIssue,
  });
};

/**
 * @desc    Get single issue details by ID
 * @route   GET /api/issues/:id
 * @access  Private (Admin: any, User: own, Technician: assigned)
 */
const getIssueById = async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid issue ID format",
    });
  }

  const issue = await Issue.findById(id).populate(POPULATE_FIELDS);
  if (!issue) {
    return res.status(404).json({
      success: false,
      message: "Issue not found",
    });
  }

  const userId = req.user._id.toString();
  const isOwner = issue.reportedBy?._id?.toString() === userId;
  const isAssignedTech = issue.assignedTo?._id?.toString() === userId;

  if (
    req.user.role === "admin" ||
    (req.user.role === "user" && isOwner) ||
    (req.user.role === "technician" && isAssignedTech)
  ) {
    return res.status(200).json({
      success: true,
      issue,
    });
  }

  return res.status(403).json({
    success: false,
    message: "Access denied: you do not have permission to view this issue",
  });
};

/**
 * @desc    Update issue details (title, description, category, and priority for Admin)
 * @route   PUT /api/issues/:id
 * @access  Private (User: own non-resolved issues, Admin: any issue)
 */
const updateIssue = async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid issue ID format",
    });
  }

  const issue = await Issue.findById(id);
  if (!issue) {
    return res.status(404).json({
      success: false,
      message: "Issue not found",
    });
  }

  const isAdmin = req.user.role === "admin";
  const isOwner = issue.reportedBy.toString() === req.user._id.toString();

  if (!isAdmin && !(req.user.role === "user" && isOwner)) {
    return res.status(403).json({
      success: false,
      message: "Access denied: you do not have permission to edit this issue",
    });
  }

  const {
    title,
    description,
    category,
    priority,
    status,
    assignedTo,
    reportedBy,
    resolutionNotes,
  } = req.body;

  // Enforce dedicated endpoints and admin controls for restricted fields
  if (reportedBy !== undefined) {
    return res.status(403).json({
      success: false,
      message: "Issue ownership cannot be changed",
    });
  }

  if (assignedTo !== undefined || status !== undefined || resolutionNotes !== undefined) {
    return res.status(400).json({
      success: false,
      message:
        "Use the dedicated /assign or /status endpoints to change assignment, status, or resolution notes",
    });
  }

  if (!isAdmin && priority !== undefined) {
    return res.status(403).json({
      success: false,
      message: "Only administrators can change issue priority",
    });
  }

  if (!isAdmin && issue.status === "Resolved") {
    return res.status(400).json({
      success: false,
      message: "Resolved issues cannot be edited by the reporter",
    });
  }

  let hasChanges = false;

  if (title !== undefined) {
    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Title must be a non-empty string",
      });
    }
    issue.title = title.trim();
    hasChanges = true;
  }

  if (description !== undefined) {
    if (typeof description !== "string" || !description.trim()) {
      return res.status(400).json({
        success: false,
        message: "Description must be a non-empty string",
      });
    }
    issue.description = description.trim();
    hasChanges = true;
  }

  if (category !== undefined) {
    if (typeof category !== "string" || !Issue.CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `Category must be one of: ${Issue.CATEGORIES.join(", ")}`,
      });
    }
    issue.category = category;
    hasChanges = true;
  }

  if (priority !== undefined) {
    if (typeof priority !== "string" || !Issue.PRIORITIES.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: `Priority must be one of: ${Issue.PRIORITIES.join(", ")}`,
      });
    }
    issue.priority = priority;
    hasChanges = true;
  }

  if (!hasChanges) {
    return res.status(400).json({
      success: false,
      message: "Provide at least one valid field to update",
    });
  }

  await issue.save();
  const updatedIssue = await Issue.findById(issue._id).populate(POPULATE_FIELDS);

  return res.status(200).json({
    success: true,
    message: "Issue updated successfully",
    issue: updatedIssue,
  });
};

/**
 * @desc    Assign a technician to an issue
 * @route   PUT /api/issues/:id/assign
 * @access  Private (Admin only)
 */
const assignTechnician = async (req, res) => {
  const { id } = req.params;
  const { technicianId } = req.body;

  if (!isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid issue ID format",
    });
  }

  if (!isValidObjectId(technicianId)) {
    return res.status(400).json({
      success: false,
      message: "Valid technicianId is required",
    });
  }

  const issue = await Issue.findById(id);
  if (!issue) {
    return res.status(404).json({
      success: false,
      message: "Issue not found",
    });
  }

  if (issue.status === "Resolved") {
    return res.status(400).json({
      success: false,
      message: "Cannot assign a technician to an already resolved issue",
    });
  }

  const technician = await User.findById(technicianId).select("-password");
  if (!technician || technician.role !== "technician") {
    return res.status(404).json({
      success: false,
      message: "Technician account not found",
    });
  }

  issue.assignedTo = technician._id;
  if (issue.status === "Pending") {
    issue.status = "Assigned";
  }

  await issue.save();
  const updatedIssue = await Issue.findById(issue._id).populate(POPULATE_FIELDS);

  return res.status(200).json({
    success: true,
    message: `Issue assigned to ${technician.name}`,
    issue: updatedIssue,
  });
};

/**
 * @desc    Update issue workflow status and optional resolution notes
 * @route   PUT /api/issues/:id/status
 * @access  Private (Assigned Technician or Admin)
 */
const updateIssueStatus = async (req, res) => {
  const { id } = req.params;
  const { status, resolutionNotes } = req.body;

  if (!isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid issue ID format",
    });
  }

  const issue = await Issue.findById(id);
  if (!issue) {
    return res.status(404).json({
      success: false,
      message: "Issue not found",
    });
  }

  const isAdmin = req.user.role === "admin";
  const isAssignedTech =
    issue.assignedTo &&
    issue.assignedTo.toString() === req.user._id.toString();

  if (!isAdmin && !(req.user.role === "technician" && isAssignedTech)) {
    return res.status(403).json({
      success: false,
      message:
        "Access denied: only the assigned technician or an administrator can update this issue status",
    });
  }

  if (status === undefined && resolutionNotes === undefined) {
    return res.status(400).json({
      success: false,
      message: "Provide a status or resolutionNotes to update",
    });
  }

  if (status !== undefined) {
    if (typeof status !== "string" || !Issue.STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${Issue.STATUSES.join(", ")}`,
      });
    }

    if (status !== issue.status) {
      const allowedNext = ALLOWED_STATUS_TRANSITIONS[issue.status] || [];
      if (!allowedNext.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status transition from "${issue.status}" to "${status}"`,
        });
      }

      if (
        (status === "Assigned" ||
          status === "In Progress" ||
          status === "Resolved") &&
        !issue.assignedTo
      ) {
        return res.status(400).json({
          success: false,
          message: "An issue must be assigned to a technician before progressing",
        });
      }

      issue.status = status;
    }
  }

  if (resolutionNotes !== undefined) {
    if (typeof resolutionNotes !== "string") {
      return res.status(400).json({
        success: false,
        message: "Resolution notes must be valid text",
      });
    }
    issue.resolutionNotes = resolutionNotes.trim();
  }

  await issue.save();
  const updatedIssue = await Issue.findById(issue._id).populate(POPULATE_FIELDS);

  return res.status(200).json({
    success: true,
    message: "Issue status updated successfully",
    issue: updatedIssue,
  });
};

/**
 * @desc    Delete an issue record
 * @route   DELETE /api/issues/:id
 * @access  Private (Admin only)
 */
const deleteIssue = async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid issue ID format",
    });
  }

  const issue = await Issue.findById(id);
  if (!issue) {
    return res.status(404).json({
      success: false,
      message: "Issue not found",
    });
  }

  await Message.deleteMany({ issue: issue._id });
  await issue.deleteOne();

  return res.status(200).json({
    success: true,
    message: "Issue deleted successfully",
    deletedId: id,
  });
};

/**
 * @desc    Get system-wide maintenance statistics for the Admin dashboard
 * @route   GET /api/dashboard/stats
 * @access  Private (Admin only)
 */
const getDashboardStats = async (_req, res) => {
  const [statusCounts, priorityCounts, categoryCounts, totalUsers, totalTechnicians, recentIssues] =
    await Promise.all([
      Issue.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Issue.aggregate([{ $group: { _id: "$priority", count: { $sum: 1 } } }]),
      Issue.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]),
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "technician" }),
      Issue.find().populate(POPULATE_FIELDS).sort({ createdAt: -1 }).limit(5),
    ]);

  const toMap = (keys, rows) => {
    const result = {};
    keys.forEach((key) => {
      result[key] = 0;
    });
    rows.forEach((row) => {
      if (row._id in result) {
        result[row._id] = row.count;
      }
    });
    return result;
  };

  const byStatus = toMap(Issue.STATUSES, statusCounts);
  const byPriority = toMap(Issue.PRIORITIES, priorityCounts);
  const byCategory = toMap(Issue.CATEGORIES, categoryCounts);

  const totalIssues = Object.values(byStatus).reduce(
    (sum, value) => sum + value,
    0
  );

  return res.status(200).json({
    success: true,
    stats: {
      totals: {
        totalIssues,
        pending: byStatus.Pending,
        assigned: byStatus.Assigned,
        inProgress: byStatus["In Progress"],
        resolved: byStatus.Resolved,
        totalUsers,
        totalTechnicians,
      },
      byStatus,
      byPriority,
      byCategory,
      recentIssues,
    },
  });
};

module.exports = {
  getIssues,
  createIssue,
  getIssueById,
  updateIssue,
  assignTechnician,
  updateIssueStatus,
  deleteIssue,
  getDashboardStats,
};
