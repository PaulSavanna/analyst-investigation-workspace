function normalizeStatus(value) {
  return String(value || "unknown").toLowerCase().replace(/_/g, " ");
}

export default function StatusPill({ value }) {
  const normalized = String(value || "unknown").toLowerCase();
  return <span className={`status-pill status-pill--${normalized}`}>{normalizeStatus(value)}</span>;
}
