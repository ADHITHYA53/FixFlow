const PRIORITY_CLASSES = {
  Low: "badge badge-low",
  Medium: "badge badge-medium",
  High: "badge badge-high",
};

export default function PriorityBadge({ priority }) {
  return (
    <span className={PRIORITY_CLASSES[priority] || "badge badge-low"}>
      {priority}
    </span>
  );
}
