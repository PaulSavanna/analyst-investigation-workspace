import Panel from "./Panel.jsx";
import StatusMessage from "./StatusMessage.jsx";
import StatusPill from "./StatusPill.jsx";
import { formatTimestamp } from "../utils/format.js";

export default function JobsPanel({ jobs, busyJobId, onRetry }) {
  return (
    <Panel title="Job recovery" subtitle="Retry failed jobs directly from the operations surface.">
      {jobs.length === 0 ? (
        <StatusMessage title="No jobs available" description="Seed data did not create background job records yet." />
      ) : (
        <div className="stack">
          {jobs.map((item) => (
            <article key={item.id} className="list-item">
              <div className="list-item__header">
                <strong className="list-item__title">{item.job_name}</strong>
                <StatusPill value={item.status} />
              </div>
              <p>{item.last_error || "No failure details recorded."}</p>
              <div className="meta-row meta-row--split">
                <span>{formatTimestamp(item.updated_at)}</span>
                <button
                  className="primary-button"
                  disabled={item.status !== "failed" || busyJobId === item.id}
                  onClick={() => onRetry(item.id)}
                >
                  {busyJobId === item.id ? "Retrying…" : "Retry failed job"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </Panel>
  );
}
