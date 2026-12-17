import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/useAuth";
import { getErrorMessage, issueAPI } from "../services/api";
import {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} from "../constants/issueOptions";
import DashboardLayout from "../components/DashboardLayout";
import SummaryCards from "../components/SummaryCards";
import IssueTable from "../components/IssueTable";
import IssueFormModal from "../components/IssueFormModal";
import IssueDetailModal from "../components/IssueDetailModal";
import ErrorBanner from "../components/ErrorBanner";

const NAV_ITEMS = [{ key: "my-issues", label: "My Issues" }];

export default function UserDashboard() {
  const { user } = useAuth();

  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [selectedIssue, setSelectedIssue] = useState(null);

  const buildParams = useCallback(() => {
    const params = {};
    if (search.trim()) params.search = search.trim();
    if (statusFilter !== "All") params.status = statusFilter;
    if (priorityFilter !== "All") params.priority = priorityFilter;
    if (categoryFilter !== "All") params.category = categoryFilter;
    return params;
  }, [search, statusFilter, priorityFilter, categoryFilter]);

  const fetchIssues = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await issueAPI.getIssues(buildParams());
      setIssues(res.data.issues || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load your maintenance issues."));
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    let active = true;
    issueAPI
      .getIssues(buildParams())
      .then((res) => {
        if (!active) return;
        setIssues(res.data.issues || []);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, "Failed to load your maintenance issues."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [buildParams]);

  const handleCreateIssue = async (payload) => {
    await issueAPI.createIssue(payload);
    setShowCreateModal(false);
    setSuccess("Your maintenance issue has been submitted.");
    await fetchIssues();
  };

  const handleEditIssue = async (payload) => {
    await issueAPI.updateIssue(editingIssue._id, payload);
    setEditingIssue(null);
    setSuccess("Issue details updated successfully.");
    await fetchIssues();
  };

  const summaryItems = [
    { label: "Total Reported", value: issues.length, accentClass: "summary-accent-blue" },
    {
      label: "Pending",
      value: issues.filter((i) => i.status === "Pending").length,
      accentClass: "summary-accent-amber",
    },
    {
      label: "Assigned / In Progress",
      value: issues.filter(
        (i) => i.status === "Assigned" || i.status === "In Progress"
      ).length,
      accentClass: "summary-accent-indigo",
    },
    {
      label: "Resolved",
      value: issues.filter((i) => i.status === "Resolved").length,
      accentClass: "summary-accent-green",
    },
  ];

  return (
    <DashboardLayout
      title="User Dashboard"
      navItems={NAV_ITEMS}
      activeNav="my-issues"
      onSelectNav={() => {}}
    >
      <div className="page-header">
        <div>
          <h2 className="page-heading">Welcome, {user?.name}</h2>
          <p className="page-subheading">
            Report facility or equipment issues and track their resolution progress.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowCreateModal(true)}
        >
          + Report New Issue
        </button>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {success && (
        <div className="alert alert-success" role="status">
          <span>{success}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setSuccess("")}
          >
            Dismiss
          </button>
        </div>
      )}

      <SummaryCards items={summaryItems} />

      <section className="card">
        <div className="card-header">
          <h3 className="card-title">My Issues</h3>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={fetchIssues}
          >
            Refresh
          </button>
        </div>

        <div className="filter-bar">
          <input
            type="search"
            className="form-control form-control-sm filter-search"
            placeholder="Search by title or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="form-control form-control-sm filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="All">All Statuses</option>
            {ISSUE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            className="form-control form-control-sm filter-select"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="All">All Priorities</option>
            {ISSUE_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            className="form-control form-control-sm filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="All">All Categories</option>
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <IssueTable
          issues={issues}
          loading={loading}
          emptyTitle="No maintenance issues yet"
          emptyMessage="Click 'Report New Issue' above to submit your first maintenance request."
          renderActions={(issue) => (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedIssue(issue)}
              >
                View
              </button>
              {issue.status !== "Resolved" && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditingIssue(issue)}
                >
                  Edit
                </button>
              )}
            </>
          )}
        />
      </section>

      {showCreateModal && (
        <IssueFormModal
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateIssue}
        />
      )}

      {editingIssue && (
        <IssueFormModal
          issue={editingIssue}
          allowPriorityEdit={false}
          onClose={() => setEditingIssue(null)}
          onSubmit={handleEditIssue}
        />
      )}

      {selectedIssue && (
        <IssueDetailModal
          issue={selectedIssue}
          onClose={() => setSelectedIssue(null)}
        />
      )}
    </DashboardLayout>
  );
}
