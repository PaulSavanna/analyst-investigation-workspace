export default function StatusMessage({ title, description, action }) {
  return (
    <div className="status-message">
      <strong>{title}</strong>
      {description ? <p>{description}</p> : null}
      {action ? <div className="status-message__action">{action}</div> : null}
    </div>
  );
}
