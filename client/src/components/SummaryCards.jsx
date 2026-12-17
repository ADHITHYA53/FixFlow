export default function SummaryCards({ items }) {
  return (
    <div className="summary-grid">
      {items.map((item) => (
        <div
          key={item.label}
          className={`summary-card ${item.accentClass || "summary-accent-blue"}`}
        >
          <div className="summary-label">{item.label}</div>
          <div className="summary-value">{item.value}</div>
        </div>
      ))}
    </div>
  );
}
