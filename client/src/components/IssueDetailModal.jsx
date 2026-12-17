import { useState } from "react";
import { useAuth } from "../context/useAuth";
import { getErrorMessage, issueAPI } from "../services/api";
import { formatDateTime } from "../constants/issueOptions";
import StatusBadge from "./StatusBadge";
import PriorityBadge from "./PriorityBadge";
import LoadingSpinner from "./LoadingSpinner";
import ErrorBanner from "./ErrorBanner";

export default function IssueDetailModal({ issue, onClose }) {
  const { user } = useAuth();

  const [showMessages, setShowMessages] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messageError, setMessageError] = useState("");
  const [messageText, setMessageText] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  if (!issue) return null;

  const currentUserId = user?.id || user?._id;
  const reporterId = issue.reportedBy?._id || issue.reportedBy;
  const isAdmin = user?.role === "admin";
  const isReporterOwner =
    user?.role === "user" &&
    Boolean(currentUserId && reporterId && String(reporterId) === String(currentUserId));

  // Technicians are strictly excluded from user-manager conversations
  const canAccessConversation = isAdmin || isReporterOwner;

  const fetchMessages = async () => {
    setLoadingMessages(true);
    setMessageError("");
    try {
      const res = await issueAPI.getIssueMessages(issue._id);
      setMessages(res.data.messages || []);
    } catch (err) {
      setMessageError(
        getErrorMessage(err, "Unable to load issue conversation.")
      );
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleToggleConversation = async () => {
    const nextOpen = !showMessages;
    setShowMessages(nextOpen);
    if (nextOpen) {
      await fetchMessages();
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    setMessageError("");

    const trimmed = messageText.trim();
    if (!trimmed) {
      setMessageError("Please enter a message before sending.");
      return;
    }

    setSendingMessage(true);
    try {
      const res = await issueAPI.sendIssueMessage(issue._id, trimmed);
      const saved = res.data?.data;
      if (saved) {
        setMessages((prev) => [...prev, saved]);
      } else {
        await fetchMessages();
      }
      setMessageText("");
    } catch (err) {
      setMessageError(getErrorMessage(err, "Failed to send message."));
    } finally {
      setSendingMessage(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">Issue Details</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          <h3 style={{ margin: "0 0 12px", fontSize: "18px" }}>{issue.title}</h3>

          <div
            style={{
              display: "flex",
              gap: "8px",
              flexWrap: "wrap",
              marginBottom: "18px",
            }}
          >
            <StatusBadge status={issue.status} />
            <PriorityBadge priority={issue.priority} />
            <span className="badge badge-low">{issue.category}</span>
          </div>

          <div className="detail-grid">
            <div>
              <div className="detail-item-label">Reported By</div>
              <div>{issue.reportedBy?.name || "Unknown"}</div>
            </div>
            <div>
              <div className="detail-item-label">Assigned Technician</div>
              <div>{issue.assignedTo?.name || "Unassigned"}</div>
            </div>
            <div>
              <div className="detail-item-label">Created At</div>
              <div>{formatDateTime(issue.createdAt)}</div>
            </div>
            <div>
              <div className="detail-item-label">Last Updated</div>
              <div>{formatDateTime(issue.updatedAt)}</div>
            </div>
          </div>

          <div className="form-group">
            <div className="detail-item-label">Description</div>
            <div className="detail-box">{issue.description}</div>
          </div>

          <div className="form-group" style={{ marginBottom: canAccessConversation ? "18px" : 0 }}>
            <div className="detail-item-label">Resolution Notes</div>
            <div className="detail-box">
              {issue.resolutionNotes
                ? issue.resolutionNotes
                : "No resolution notes added yet."}
            </div>
          </div>

          {canAccessConversation && (
            <div className="conversation-section">
              <div className="conversation-header">
                <div>
                  <div className="detail-item-label" style={{ marginBottom: 2 }}>
                    Issue Communication
                  </div>
                  <span className="form-hint">
                    Private in-app messages between the reporter and manager.
                  </span>
                </div>

                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleToggleConversation}
                >
                  {showMessages
                    ? "Hide Messages"
                    : isAdmin
                      ? "View & Reply"
                      : "Contact Manager"}
                </button>
              </div>

              {showMessages && (
                <div className="conversation-panel">
                  <ErrorBanner
                    message={messageError}
                    onDismiss={() => setMessageError("")}
                  />

                  {loadingMessages ? (
                    <LoadingSpinner message="Loading conversation..." />
                  ) : messages.length === 0 ? (
                    <div className="conversation-empty">
                      No messages yet. Send a message below to discuss this issue.
                    </div>
                  ) : (
                    <div className="message-list">
                      {messages.map((msg) => {
                        const senderId = msg.sender?._id || msg.sender;
                        const isOwn =
                          currentUserId &&
                          senderId &&
                          String(senderId) === String(currentUserId);
                        const roleLabel =
                          msg.senderRole === "admin" ? "Manager" : "Reporter";

                        return (
                          <div
                            key={msg._id}
                            className={`message-item ${isOwn ? "message-own" : "message-other"}`}
                          >
                            <div className="message-meta">
                              <span className="message-sender">
                                {msg.sender?.name || roleLabel}{" "}
                                <span className="message-role-tag">
                                  ({roleLabel})
                                </span>
                              </span>
                              <span className="message-time">
                                {formatDateTime(msg.createdAt)}
                              </span>
                            </div>
                            <div className="message-content">{msg.content}</div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form onSubmit={handleSendMessage} className="message-form">
                    <textarea
                      className="form-control"
                      rows={2}
                      placeholder={
                        isAdmin
                          ? "Write a reply to the reporter..."
                          : "Write a message to the maintenance manager..."
                      }
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      maxLength={1000}
                      disabled={sendingMessage}
                    />
                    <div className="message-form-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={fetchMessages}
                        disabled={loadingMessages || sendingMessage}
                      >
                        Refresh
                      </button>
                      <button
                        type="submit"
                        className="btn btn-primary btn-sm"
                        disabled={sendingMessage}
                      >
                        {sendingMessage ? "Sending..." : "Send Message"}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
