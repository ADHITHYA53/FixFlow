const express = require("express");
const {
  getIssues,
  createIssue,
  getIssueById,
  updateIssue,
  assignTechnician,
  updateIssueStatus,
  deleteIssue,
} = require("../controllers/issueController");
const {
  getIssueMessages,
  createIssueMessage,
} = require("../controllers/messageController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// All issue routes require an authenticated & email-verified JWT
router.use(protect);

router
  .route("/")
  .get(getIssues)
  .post(authorize("user", "admin"), createIssue);

router
  .route("/:id")
  .get(getIssueById)
  .put(authorize("user", "admin"), updateIssue)
  .delete(authorize("admin"), deleteIssue);

router.put("/:id/assign", authorize("admin"), assignTechnician);
router.put(
  "/:id/status",
  authorize("technician", "admin"),
  updateIssueStatus
);

// Issue-based private communication between reporter and manager/admin
router
  .route("/:id/messages")
  .get(authorize("user", "admin"), getIssueMessages)
  .post(authorize("user", "admin"), createIssueMessage);

module.exports = router;
