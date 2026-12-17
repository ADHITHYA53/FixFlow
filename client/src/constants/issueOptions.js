export const ISSUE_CATEGORIES = [
  "Electrical",
  "Plumbing",
  "Equipment",
  "Furniture",
  "Network",
  "Other",
];

export const ISSUE_PRIORITIES = ["Low", "Medium", "High"];

export const ISSUE_STATUSES = [
  "Pending",
  "Assigned",
  "In Progress",
  "Resolved",
];

export const getDashboardPath = (role) => {
  if (role === "admin") return "/admin";
  if (role === "technician") return "/technician";
  return "/dashboard";
};

export const formatDate = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export const formatDateTime = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};
