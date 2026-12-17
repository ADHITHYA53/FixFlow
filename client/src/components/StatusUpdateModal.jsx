import { useState } from "react";
import ErrorBanner from "./ErrorBanner";
import StatusBadge from "./StatusBadge";

const NEXT_STATUS_OPTIONS = {
  Assigned: ["Assigned", "In Progress", "Resolved"],
  "In Progress": ["In Progress", "Resolved"],
  Resolved: ["Resolved"],
};

export default function StatusUpdateModal({ issue, onClose, onSubmit }) {
  const allowedOptions = NEXT_STATUS_OPTIONS[issue.status] || [issue.status];
  const [status, setStatus] = useState(
    allowedOptions.includes("In Progress") && issue.status === "Assigned"
      ? "In Progress"
      : issue.status
  );
  const [resolutionNotes, setResolutionNotes] = useState(
    issue.resolutionNotes || ""
  );
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await onSubmit(issue._id, {
        status,
        resolutionNotes: resolutionNotes.trim(),
      });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to update issue status."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">Update Work Progress</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <ErrorBanner message={error} onDismiss={() => setError("")} />

            <div style={{ marginBottom: "16px" }}>
              <div className="issue-title-cell" style={{ marginBottom: "6px" }}>
                {issue.title}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span className="form-hint">Current status:</span>
                <StatusBadge status={issue.status} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="tech-status-select">
                New Status
              </label>
              <select
                id="tech-status-select"
                className="form-control"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {allowedOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="tech-resolution-notes">
                Resolution Notes
              </label>
              <textarea
                id="tech-resolution-notes"
                className="form-control"
                placeholder="Document diagnostic findings, parts replaced, or repair details..."
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                maxLength={1500}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? "Updating..." : "Save Update"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
