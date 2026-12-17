const STATUS_CLASSES = {
  Pending: "badge badge-pending",
  Assigned: "badge badge-assigned",
  "In Progress": "badge badge-in-progress",
  Resolved: "badge badge-resolved",
};

export default function StatusBadge({ status }) {
  return (
    <span className={STATUS_CLASSES[status] || "badge badge-low"}>
      {status}
    </span>
  );
}
