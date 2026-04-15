import Panel from "./Panel.jsx";
import StatusMessage from "./StatusMessage.jsx";
import StatusPill from "./StatusPill.jsx";
import { formatEventType, formatTimestamp } from "../utils/format.js";

export default function CaseDetailPanel({
  caseItem,
  events,
  eventsLoading,
  eventsError,
  noteError,
  noteSaving,
  noteValue,
  onNoteChange,
  onStatusChange,
  onSubmitNote,
}) {
  if (!caseItem) {
    return (
      <Panel title="Case details" subtitle="Select a case to inspect its timeline and add analyst notes.">
        <StatusMessage title="No case selected" description="Choose a case from the queue to inspect its event history." />
      </Panel>
    );
  }

  return (
    <Panel title="Case details" subtitle="Inspect event history, update status, and append a new analyst note.">
      <article className="detail-card">
        <div className="detail-card__header">
          <div>
            <p className="eyebrow">Selected case</p>
            <h3>{caseItem.title}</h3>
          </div>
          <StatusPill value={caseItem.severity} />
        </div>
        <p className="detail-card__subject">{caseItem.subject}</p>
        <div className="detail-card__meta">
          <div>
            <span>Status</span>
            <StatusPill value={caseItem.status} />
          </div>
          <div>
            <span>Created</span>
            <strong>{formatTimestamp(caseItem.created_at)}</strong>
          </div>
        </div>
        <label className="field-row" htmlFor={`case-status-${caseItem.id}`}>
          <span>Case status</span>
          <select id={`case-status-${caseItem.id}`} value={caseItem.status} onChange={(event) => onStatusChange(caseItem.id, event.target.value)}>
            <option value="open">open</option>
            <option value="in_review">in_review</option>
            <option value="resolved">resolved</option>
          </select>
        </label>
      </article>

      <div className="detail-section">
        <div className="detail-section__header">
          <h3>Event timeline</h3>
          {eventsLoading ? <span className="detail-section__meta">Loading…</span> : <span className="detail-section__meta">{events.length} entries</span>}
        </div>
        {eventsError ? <StatusMessage title="Timeline unavailable" description={eventsError} /> : null}
        {!eventsError && !eventsLoading && events.length === 0 ? (
          <StatusMessage title="No events yet" description="This case does not have timeline entries yet." />
        ) : null}
        {!eventsError && events.length > 0 ? (
          <div className="timeline">
            {events.map((item) => (
              <article key={item.id} className="timeline-entry">
                <div className="timeline-entry__header">
                  <strong>{formatEventType(item.event_type)}</strong>
                  <span>{formatTimestamp(item.created_at)}</span>
                </div>
                <p>{item.details}</p>
              </article>
            ))}
          </div>
        ) : null}
      </div>

      <form className="detail-section" onSubmit={onSubmitNote}>
        <div className="detail-section__header">
          <h3>Add analyst note</h3>
          <span className="detail-section__meta">Creates a new case event</span>
        </div>
        <label className="field-row" htmlFor="case-note">
          <span>Note</span>
          <textarea
            id="case-note"
            name="details"
            rows="4"
            value={noteValue}
            onChange={onNoteChange}
            placeholder="Add investigation context, handoff notes, or the reason for a status change."
          />
        </label>
        {noteError ? <p className="auth-error">{noteError}</p> : null}
        <div className="detail-actions">
          <button className="primary-button" type="submit" disabled={noteSaving}>
            {noteSaving ? "Saving note…" : "Add note"}
          </button>
        </div>
      </form>
    </Panel>
  );
}
