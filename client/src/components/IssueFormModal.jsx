import { useState } from "react";
import {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
} from "../constants/issueOptions";
import ErrorBanner from "./ErrorBanner";

export default function IssueFormModal({
  issue = null,
  allowPriorityEdit = true,
  onClose,
  onSubmit,
}) {
  const isEditing = Boolean(issue);

  const [title, setTitle] = useState(issue?.title || "");
  const [description, setDescription] = useState(issue?.description || "");
  const [category, setCategory] = useState(
    issue?.category || ISSUE_CATEGORIES[0]
  );
  const [priority, setPriority] = useState(issue?.priority || "Medium");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (trimmedTitle.length < 3) {
      setError("Title must be at least 3 characters long.");
      return;
    }

    if (trimmedDescription.length < 10) {
      setError("Description must be at least 10 characters long.");
      return;
    }

    const payload = {
      title: trimmedTitle,
      description: trimmedDescription,
      category,
    };

    if (!isEditing || allowPriorityEdit) {
      payload.priority = priority;
    }

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to save issue."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            {isEditing ? "Edit Maintenance Issue" : "Report New Maintenance Issue"}
          </h2>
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

            <div className="form-group">
              <label className="form-label" htmlFor="issue-title">
                Issue Title
              </label>
              <input
                id="issue-title"
                type="text"
                className="form-control"
                placeholder="e.g., Broken projector in Room 204"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="issue-category">
                  Category
                </label>
                <select
                  id="issue-category"
                  className="form-control"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {ISSUE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {(!isEditing || allowPriorityEdit) && (
                <div className="form-group">
                  <label className="form-label" htmlFor="issue-priority">
                    Priority
                  </label>
                  <select
                    id="issue-priority"
                    className="form-control"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    {ISSUE_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="issue-description">
                Description
              </label>
              <textarea
                id="issue-description"
                className="form-control"
                placeholder="Describe the location, symptoms, and urgency..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={2000}
                required
              />
              <span className="form-hint">
                Minimum 10 characters. Include room number or asset details if available.
              </span>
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
              {submitting
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Submit Issue"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
