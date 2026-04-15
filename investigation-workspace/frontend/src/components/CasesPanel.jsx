import Panel from "./Panel.jsx";
import StatusMessage from "./StatusMessage.jsx";
import StatusPill from "./StatusPill.jsx";
import { formatTimestamp } from "../utils/format.js";

export default function CasesPanel({ cases, selectedCaseId, onSelectCase }) {
  return (
    <Panel title="Cases" subtitle="Active investigation queue with a dedicated timeline view for the selected case.">
      {cases.length === 0 ? (
        <StatusMessage title="No cases yet" description="Create a case through the API to populate the workspace." />
      ) : (
        <div className="stack">
          {cases.map((item) => {
            const isSelected = item.id === selectedCaseId;

            return (
              <article key={item.id} className={`list-item ${isSelected ? "list-item--selected" : ""}`}>
                <div className="list-item__header">
                  <strong className="list-item__title">{item.title}</strong>
                  <StatusPill value={item.severity} />
                </div>
                <p>{item.subject}</p>
                <div className="meta-row meta-row--split">
                  <StatusPill value={item.status} />
                  <span>{formatTimestamp(item.created_at)}</span>
                </div>
                <div className="meta-row meta-row--split meta-row--controls">
                  <span>{isSelected ? "Timeline open" : "Open the detail timeline"}</span>
                  <button className="secondary-button" onClick={() => onSelectCase(item.id)}>
                    {isSelected ? "Viewing case" : "Open details"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
