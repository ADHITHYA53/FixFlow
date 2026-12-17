import { useCallback, useEffect, useState } from "react";
import {
  authAPI,
  dashboardAPI,
  getErrorMessage,
  issueAPI,
} from "../services/api";
import {
  formatDate,
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} from "../constants/issueOptions";
import DashboardLayout from "../components/DashboardLayout";
import SummaryCards from "../components/SummaryCards";
import IssueTable from "../components/IssueTable";
import IssueFormModal from "../components/IssueFormModal";
import IssueDetailModal from "../components/IssueDetailModal";
import ConfirmDialog from "../components/ConfirmDialog";
import ErrorBanner from "../components/ErrorBanner";
import LoadingSpinner from "../components/LoadingSpinner";

const NAV_ITEMS = [
  { key: "overview", label: "Dashboard Overview" },
  { key: "issues", label: "Manage Issues" },
  { key: "technicians", label: "Technicians" },
];

export default function AdminDashboard() {
  const [activeNav, setActiveNav] = useState("overview");

  const [stats, setStats] = useState(null);
  const [issues, setIssues] = useState([]);
  const [technicians, setTechnicians] = useState([]);

  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingIssues, setLoadingIssues] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [selectedIssue, setSelectedIssue] = useState(null);
  const [editingIssue, setEditingIssue] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Technician creation form state
  const [techName, setTechName] = useState("");
  const [techEmail, setTechEmail] = useState("");
  const [techPassword, setTechPassword] = useState("");
  const [creatingTech, setCreatingTech] = useState(false);

  const buildIssueParams = useCallback(() => {
    const params = {};
    if (search.trim()) params.search = search.trim();
    if (statusFilter !== "All") params.status = statusFilter;
    if (priorityFilter !== "All") params.priority = priorityFilter;
    if (categoryFilter !== "All") params.category = categoryFilter;
    return params;
  }, [search, statusFilter, priorityFilter, categoryFilter]);

  const fetchStatsAndTechnicians = useCallback(async () => {
    setLoadingStats(true);
    try {
      const [statsRes, techRes] = await Promise.all([
        dashboardAPI.getStats(),
        authAPI.getTechnicians(),
      ]);
      setStats(statsRes.data.stats);
      setTechnicians(techRes.data.technicians || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load admin statistics."));
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const fetchIssues = useCallback(async () => {
    setLoadingIssues(true);
    try {
      const res = await issueAPI.getIssues(buildIssueParams());
      setIssues(res.data.issues || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load reported issues."));
    } finally {
      setLoadingIssues(false);
    }
  }, [buildIssueParams]);

  useEffect(() => {
    let active = true;
    Promise.all([dashboardAPI.getStats(), authAPI.getTechnicians()])
      .then(([statsRes, techRes]) => {
        if (!active) return;
        setStats(statsRes.data.stats);
        setTechnicians(techRes.data.technicians || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, "Failed to load admin statistics."));
      })
      .finally(() => {
        if (active) setLoadingStats(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    issueAPI
      .getIssues(buildIssueParams())
      .then((res) => {
        if (!active) return;
        setIssues(res.data.issues || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, "Failed to load reported issues."));
      })
      .finally(() => {
        if (active) setLoadingIssues(false);
      });

    return () => {
      active = false;
    };
  }, [buildIssueParams]);

  const refreshAll = async () => {
    await Promise.all([fetchStatsAndTechnicians(), fetchIssues()]);
  };

  const handleAssignTechnician = async (issueId, technicianId) => {
    if (!technicianId) return;
    setError("");
    try {
      const res = await issueAPI.assignTechnician(issueId, technicianId);
      setSuccess(res.data.message || "Technician assigned.");
      await refreshAll();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to assign technician."));
    }
  };

  const handleCreateIssue = async (payload) => {
    await issueAPI.createIssue(payload);
    setShowCreateModal(false);
    setSuccess("Maintenance issue created successfully.");
    await refreshAll();
  };

  const handleEditIssue = async (payload) => {
    await issueAPI.updateIssue(editingIssue._id, payload);
    setEditingIssue(null);
    setSuccess("Issue updated successfully.");
    await refreshAll();
  };

  const handleDeleteIssue = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      await issueAPI.deleteIssue(deleteTarget._id);
      setDeleteTarget(null);
      setSuccess("Issue deleted successfully.");
      await refreshAll();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete issue."));
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateTechnician = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (techName.trim().length < 2) {
      setError("Technician name must be at least 2 characters.");
      return;
    }

    if (techPassword.length < 6 || !/\S/.test(techPassword)) {
      setError("Technician password must be at least 6 non-whitespace characters.");
      return;
    }

    setCreatingTech(true);
    try {
      const res = await authAPI.createTechnician({
        name: techName.trim(),
        email: techEmail.trim(),
        password: techPassword,
      });
      setTechName("");
      setTechEmail("");
      setTechPassword("");
      setSuccess(
        res.data?.message ||
          "Technician account created. Verification email sent."
      );
      await fetchStatsAndTechnicians();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to create technician account."));
    } finally {
      setCreatingTech(false);
    }
  };

  const totals = stats?.totals || {
    totalIssues: 0,
    pending: 0,
    assigned: 0,
    inProgress: 0,
    resolved: 0,
    totalTechnicians: 0,
  };

  const summaryItems = [
    { label: "Total Issues", value: totals.totalIssues, accentClass: "summary-accent-blue" },
    { label: "Pending", value: totals.pending, accentClass: "summary-accent-amber" },
    { label: "Assigned", value: totals.assigned, accentClass: "summary-accent-blue" },
    { label: "In Progress", value: totals.inProgress, accentClass: "summary-accent-indigo" },
    { label: "Resolved", value: totals.resolved, accentClass: "summary-accent-green" },
    { label: "Technicians", value: totals.totalTechnicians, accentClass: "summary-accent-blue" },
  ];

  const getPercentage = (count) => {
    if (!totals.totalIssues) return 0;
    return Math.round((count / totals.totalIssues) * 100);
  };

  const renderIssueActions = (issue) => (
    <>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => setSelectedIssue(issue)}
      >
        View
      </button>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => setEditingIssue(issue)}
      >
        Edit
      </button>
      {issue.status !== "Resolved" && (
        <select
          className="form-control form-control-sm"
          style={{ width: "auto", minWidth: "145px" }}
          value={issue.assignedTo?._id || ""}
          onChange={(e) => handleAssignTechnician(issue._id, e.target.value)}
          aria-label={`Assign technician to ${issue.title}`}
        >
          <option value="" disabled>
            Assign technician...
          </option>
          {technicians.map((tech) => (
            <option key={tech.id} value={tech.id}>
              {tech.name}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        className="btn btn-danger btn-sm"
        onClick={() => setDeleteTarget(issue)}
      >
        Delete
      </button>
    </>
  );

  return (
    <DashboardLayout
      title="Administrator Dashboard"
      navItems={NAV_ITEMS}
      activeNav={activeNav}
      onSelectNav={setActiveNav}
    >
      <div className="page-header">
        <div>
          <h2 className="page-heading">Maintenance Operations Center</h2>
          <p className="page-subheading">
            Monitor reported issues, assign technicians, and manage priorities across the organization.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowCreateModal(true)}
        >
          + New Issue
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

      {activeNav === "overview" && (
        <>
          {loadingStats ? (
            <LoadingSpinner message="Loading dashboard statistics..." />
          ) : (
            <>
              <SummaryCards items={summaryItems} />

              <div className="distribution-grid">
                <section className="card">
                  <div className="card-header">
                    <h3 className="card-title">Issue Status Distribution</h3>
                  </div>
                  <div className="card-body">
                    {[
                      { label: "Pending", count: totals.pending, fill: "dist-fill-amber" },
                      { label: "Assigned", count: totals.assigned, fill: "" },
                      { label: "In Progress", count: totals.inProgress, fill: "dist-fill-indigo" },
                      { label: "Resolved", count: totals.resolved, fill: "dist-fill-green" },
                    ].map((row) => (
                      <div key={row.label} className="dist-item">
                        <div className="dist-row">
                          <span>{row.label}</span>
                          <span>
                            {row.count} ({getPercentage(row.count)}%)
                          </span>
                        </div>
                        <div className="dist-track">
                          <div
                            className={`dist-fill ${row.fill}`}
                            style={{ width: `${getPercentage(row.count)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="card">
                  <div className="card-header">
                    <h3 className="card-title">Priority Breakdown</h3>
                  </div>
                  <div className="card-body">
                    {[
                      { label: "High", count: stats?.byPriority?.High || 0, fill: "dist-fill-danger" },
                      { label: "Medium", count: stats?.byPriority?.Medium || 0, fill: "dist-fill-amber" },
                      { label: "Low", count: stats?.byPriority?.Low || 0, fill: "" },
                    ].map((row) => (
                      <div key={row.label} className="dist-item">
                        <div className="dist-row">
                          <span>{row.label} Priority</span>
                          <span>
                            {row.count} ({getPercentage(row.count)}%)
                          </span>
                        </div>
                        <div className="dist-track">
                          <div
                            className={`dist-fill ${row.fill}`}
                            style={{ width: `${getPercentage(row.count)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <section className="card">
                <div className="card-header">
                  <h3 className="card-title">Recent Issues</h3>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setActiveNav("issues")}
                  >
                    View All Issues
                  </button>
                </div>

                <IssueTable
                  issues={stats?.recentIssues || []}
                  loading={false}
                  showReporter
                  emptyTitle="No issues reported yet"
                  emptyMessage="Reported maintenance issues will appear here."
                  renderActions={renderIssueActions}
                />
              </section>
            </>
          )}
        </>
      )}

      {activeNav === "issues" && (
        <section className="card">
          <div className="card-header">
            <h3 className="card-title">All Reported Issues</h3>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={refreshAll}
            >
              Refresh
            </button>
          </div>

          <div className="filter-bar">
            <input
              type="search"
              className="form-control form-control-sm filter-search"
              placeholder="Search issues by title or description..."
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
            loading={loadingIssues}
            showReporter
            emptyTitle="No matching issues"
            emptyMessage="Try clearing your search or adjusting filter selections."
            renderActions={renderIssueActions}
          />
        </section>
      )}

      {activeNav === "technicians" && (
        <div className="split-grid">
          <section className="card">
            <div className="card-header">
              <h3 className="card-title">Add Technician Account</h3>
            </div>
            <div className="card-body">
              <form onSubmit={handleCreateTechnician}>
                <div className="form-group">
                  <label className="form-label" htmlFor="tech-name">
                    Technician Name
                  </label>
                  <input
                    id="tech-name"
                    type="text"
                    className="form-control"
                    placeholder="Ravi Kumar"
                    value={techName}
                    onChange={(e) => setTechName(e.target.value)}
                    maxLength={80}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="tech-email">
                    Email Address
                  </label>
                  <input
                    id="tech-email"
                    type="email"
                    className="form-control"
                    placeholder="tech@organization.edu"
                    value={techEmail}
                    onChange={(e) => setTechEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="tech-password">
                    Temporary Password
                  </label>
                  <input
                    id="tech-password"
                    type="password"
                    className="form-control"
                    placeholder="Minimum 6 characters"
                    value={techPassword}
                    onChange={(e) => setTechPassword(e.target.value)}
                    maxLength={72}
                    required
                  />
                  <span className="form-hint">
                    A verification email will be sent; the technician must verify
                    their email before signing in.
                  </span>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: "100%" }}
                  disabled={creatingTech}
                >
                  {creatingTech ? "Creating..." : "Create Technician"}
                </button>
              </form>
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <h3 className="card-title">
                Registered Technicians ({technicians.length})
              </h3>
            </div>

            {technicians.length === 0 ? (
              <div className="empty-state">
                <h4>No technicians registered yet</h4>
                <p>
                  Use the form on the left to add maintenance technicians before assigning issues.
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Verification</th>
                      <th>Active Issues</th>
                      <th>Added</th>
                    </tr>
                  </thead>
                  <tbody>
                    {technicians.map((tech) => {
                      const activeCount = issues.filter(
                        (i) =>
                          i.assignedTo?._id === tech.id &&
                          i.status !== "Resolved"
                      ).length;
                      return (
                        <tr key={tech.id}>
                          <td>
                            <div className="issue-title-cell">{tech.name}</div>
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                tech.isEmailVerified
                                  ? "badge-resolved"
                                  : "badge-pending"
                              }`}
                            >
                              {tech.isEmailVerified
                                ? "Verified"
                                : "Pending Verification"}
                            </span>
                          </td>
                          <td>{activeCount}</td>
                          <td>{formatDate(tech.createdAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {showCreateModal && (
        <IssueFormModal
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateIssue}
        />
      )}

      {editingIssue && (
        <IssueFormModal
          issue={editingIssue}
          allowPriorityEdit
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

      {deleteTarget && (
        <ConfirmDialog
          title="Delete Maintenance Issue"
          message={`Are you sure you want to permanently delete "${deleteTarget.title}"? This action cannot be undone.`}
          confirmLabel="Delete Issue"
          loading={deleting}
          onConfirm={handleDeleteIssue}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </DashboardLayout>
  );
}
