import StatusBadge from "./StatusBadge";
import PriorityBadge from "./PriorityBadge";
import LoadingSpinner from "./LoadingSpinner";
import { formatDate } from "../constants/issueOptions";

export default function IssueTable({
  issues,
  loading = false,
  emptyTitle = "No issues found",
  emptyMessage = "There are no maintenance issues matching your current view.",
  showReporter = false,
  showAssigned = true,
  renderActions,
}) {
  if (loading) {
    return <LoadingSpinner message="Loading issues..." />;
  }

  if (!issues || issues.length === 0) {
    return (
      <div className="empty-state">
        <h4>{emptyTitle}</h4>
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Issue</th>
            <th>Category</th>
            <th>Priority</th>
            <th>Status</th>
            {showReporter && <th>Reported By</th>}
            {showAssigned && <th>Assigned To</th>}
            <th>Created</th>
            {renderActions && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue._id}>
              <td>
                <div className="issue-title-cell">{issue.title}</div>
                <div className="issue-meta-sub">
                  {issue.description.length > 70
                    ? `${issue.description.slice(0, 70)}...`
                    : issue.description}
                </div>
              </td>
              <td>{issue.category}</td>
              <td>
                <PriorityBadge priority={issue.priority} />
              </td>
              <td>
                <StatusBadge status={issue.status} />
              </td>
              {showReporter && (
                <td>{issue.reportedBy?.name || "Unknown"}</td>
              )}
              {showAssigned && (
                <td>{issue.assignedTo?.name || "Unassigned"}</td>
              )}
              <td>{formatDate(issue.createdAt)}</td>
              {renderActions && (
                <td>
                  <div className="actions-cell">{renderActions(issue)}</div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
