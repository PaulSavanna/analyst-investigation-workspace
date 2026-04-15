import Panel from "./Panel.jsx";
import StatusMessage from "./StatusMessage.jsx";
import StatusPill from "./StatusPill.jsx";
import { formatTimestamp } from "../utils/format.js";

export default function LogsPanel({ logs }) {
  return (
    <Panel title="Diagnostics" subtitle="Most recent log events across the seeded components.">
      {logs.length === 0 ? (
        <StatusMessage title="No logs captured" description="Seed data did not produce diagnostic events yet." />
      ) : (
        <div className="stack">
          {logs.map((item) => (
            <article key={item.id} className="list-item">
              <div className="list-item__header">
                <strong className="list-item__title">{item.component}</strong>
                <StatusPill value={item.level} />
              </div>
              <p>{item.message}</p>
              <div className="meta-row meta-row--split">
                <span>{item.trace_id}</span>
                <span>{formatTimestamp(item.created_at)}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </Panel>
  );
}
