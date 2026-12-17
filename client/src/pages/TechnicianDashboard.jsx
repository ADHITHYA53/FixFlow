import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/useAuth";
import { getErrorMessage, issueAPI } from "../services/api";
import { ISSUE_PRIORITIES } from "../constants/issueOptions";
import DashboardLayout from "../components/DashboardLayout";
import SummaryCards from "../components/SummaryCards";
import IssueTable from "../components/IssueTable";
import IssueDetailModal from "../components/IssueDetailModal";
import StatusUpdateModal from "../components/StatusUpdateModal";
import ErrorBanner from "../components/ErrorBanner";

const NAV_ITEMS = [
  { key: "assigned", label: "Assigned Issues" },
  { key: "completed", label: "Completed Work" },
];

export default function TechnicianDashboard() {
  const { user } = useAuth();

  const [activeNav, setActiveNav] = useState("assigned");
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const [selectedIssue, setSelectedIssue] = useState(null);
  const [updatingIssue, setUpdatingIssue] = useState(null);

  const buildParams = useCallback(() => {
    const params = {};
    if (search.trim()) params.search = search.trim();
    if (priorityFilter !== "All") params.priority = priorityFilter;
    return params;
  }, [search, priorityFilter]);

  const fetchAssignedIssues = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await issueAPI.getIssues(buildParams());
      setIssues(res.data.issues || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load your assigned issues."));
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
        setError(getErrorMessage(err, "Failed to load your assigned issues."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [buildParams]);

  const handleStatusUpdate = async (issueId, payload) => {
    await issueAPI.updateIssueStatus(issueId, payload);
    setUpdatingIssue(null);
    setSuccess("Issue status and resolution notes updated.");
    await fetchAssignedIssues();
  };

  const activeIssues = issues.filter((i) => i.status !== "Resolved");
  const completedIssues = issues.filter((i) => i.status === "Resolved");

  const summaryItems = [
    { label: "Total Assigned", value: issues.length, accentClass: "summary-accent-blue" },
    {
      label: "Assigned",
      value: issues.filter((i) => i.status === "Assigned").length,
      accentClass: "summary-accent-amber",
    },
    {
      label: "In Progress",
      value: issues.filter((i) => i.status === "In Progress").length,
      accentClass: "summary-accent-indigo",
    },
    {
      label: "Completed",
      value: completedIssues.length,
      accentClass: "summary-accent-green",
    },
  ];

  const displayedIssues =
    activeNav === "completed" ? completedIssues : activeIssues;

  return (
    <DashboardLayout
      title="Technician Dashboard"
      navItems={NAV_ITEMS}
      activeNav={activeNav}
      onSelectNav={setActiveNav}
    >
      <div className="page-header">
        <div>
          <h2 className="page-heading">Technician Workspace – {user?.name}</h2>
          <p className="page-subheading">
            Review assigned maintenance tasks, update progress, and record resolution notes.
          </p>
        </div>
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
          <h3 className="card-title">
            {activeNav === "completed" ? "Completed Work" : "Assigned Issues"}
          </h3>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={fetchAssignedIssues}
          >
            Refresh
          </button>
        </div>

        <div className="filter-bar">
          <input
            type="search"
            className="form-control form-control-sm filter-search"
            placeholder="Search assigned issues..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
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
        </div>

        <IssueTable
          issues={displayedIssues}
          loading={loading}
          showReporter
          showAssigned={false}
          emptyTitle={
            activeNav === "completed"
              ? "No completed work yet"
              : "No active assigned issues"
          }
          emptyMessage={
            activeNav === "completed"
              ? "Resolved maintenance issues will appear here for reference."
              : "You currently have no pending assigned issues."
          }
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
                  className="btn btn-primary btn-sm"
                  onClick={() => setUpdatingIssue(issue)}
                >
                  Update Status
                </button>
              )}
            </>
          )}
        />
      </section>

      {selectedIssue && (
        <IssueDetailModal
          issue={selectedIssue}
          onClose={() => setSelectedIssue(null)}
        />
      )}

      {updatingIssue && (
        <StatusUpdateModal
          issue={updatingIssue}
          onClose={() => setUpdatingIssue(null)}
          onSubmit={handleStatusUpdate}
        />
      )}
    </DashboardLayout>
  );
}
