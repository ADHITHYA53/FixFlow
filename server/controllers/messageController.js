const mongoose = require("mongoose");
const Issue = require("../models/Issue");
const Message = require("../models/Message");

const SENDER_SELECT = "name role";

/**
 * Verifies the issue exists and the requesting user is either an Admin
 * or the User who reported the issue. Technicians and other users are blocked.
 */
const loadAuthorizedIssue = async (issueId, user, res) => {
  if (typeof issueId !== "string" || !mongoose.Types.ObjectId.isValid(issueId)) {
    res.status(400).json({
      success: false,
      message: "Invalid issue ID format",
    });
    return null;
  }

  const issue = await Issue.findById(issueId);
  if (!issue) {
    res.status(404).json({
      success: false,
      message: "Issue not found",
    });
    return null;
  }

  const isAdmin = user.role === "admin";
  const isReporter =
    user.role === "user" &&
    issue.reportedBy.toString() === user._id.toString();

  if (!isAdmin && !isReporter) {
    res.status(403).json({
      success: false,
      message:
        "Access denied: only the issue reporter and administrators can access this conversation",
    });
    return null;
  }

  return issue;
};

/**
 * @desc    Get all conversation messages for a specific issue
 * @route   GET /api/issues/:id/messages
 * @access  Private (Issue reporter or Admin only)
 */
const getIssueMessages = async (req, res) => {
  const issue = await loadAuthorizedIssue(req.params.id, req.user, res);
  if (!issue) return undefined;

  const messages = await Message.find({ issue: issue._id })
    .populate({ path: "sender", select: SENDER_SELECT })
    .sort({ createdAt: 1 });

  return res.status(200).json({
    success: true,
    count: messages.length,
    messages,
  });
};

/**
 * @desc    Send a new message in an issue conversation
 * @route   POST /api/issues/:id/messages
 * @access  Private (Issue reporter or Admin only)
 */
const createIssueMessage = async (req, res) => {
  const issue = await loadAuthorizedIssue(req.params.id, req.user, res);
  if (!issue) return undefined;

  const { content } = req.body;
  if (typeof content !== "string" || !content.trim()) {
    return res.status(400).json({
      success: false,
      message: "Message content cannot be empty",
    });
  }

  const trimmed = content.trim();
  if (trimmed.length > 1000) {
    return res.status(400).json({
      success: false,
      message: "Message cannot exceed 1000 characters",
    });
  }

  const created = await Message.create({
    issue: issue._id,
    sender: req.user._id,
    senderRole: req.user.role,
    content: trimmed,
  });

  const populated = await Message.findById(created._id).populate({
    path: "sender",
    select: SENDER_SELECT,
  });

  return res.status(201).json({
    success: true,
    message: "Message sent",
    data: populated,
  });
};

module.exports = {
  getIssueMessages,
  createIssueMessage,
};
