import CaseDetailPanel from "./components/CaseDetailPanel.jsx";
import CasesPanel from "./components/CasesPanel.jsx";
import JobsPanel from "./components/JobsPanel.jsx";
import LoginPanel from "./components/LoginPanel.jsx";
import LogsPanel from "./components/LogsPanel.jsx";
import StatusMessage from "./components/StatusMessage.jsx";
import useWorkspaceDashboard from "./hooks/useWorkspaceDashboard.js";

export default function App() {
  const {
    authError,
    authLoading,
    authenticated,
    busyJobId,
    caseEvents,
    changeCaseStatus,
    counts,
    credentials,
    dashboard,
    error,
    eventsError,
    eventsLoading,
    loadDashboard,
    loading,
    noteError,
    noteSaving,
    noteValue,
    retryFailedJob,
    selectCase,
    selectedCase,
    selectedCaseId,
    session,
    signIn,
    signOut,
    submitNote,
    updateCredentials,
    updateNoteValue,
  } = useWorkspaceDashboard();

  if (!authenticated) {
    return <LoginPanel credentials={credentials} onChange={updateCredentials} onSubmit={signIn} loading={authLoading} error={authError} />;
  }

  return (
    <main className="page-shell">
      <section className="hero">
        <div>
          <p className="eyebrow">Operations dashboard</p>
          <h1>Investigation Workspace</h1>
          <p className="hero__copy">
            Review live cases, manage timeline notes, inspect diagnostic logs, and retry failed jobs without leaving the dashboard.
          </p>
          <p className="hero__meta">
            Signed in as <strong>{session.username || "analyst"}</strong> in <strong>{session.environment || "development"}</strong>
          </p>
        </div>
        <div className="hero-actions">
          <button className="secondary-button" onClick={() => loadDashboard()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          <button className="ghost-button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </section>

      {error ? (
        <StatusMessage
          title="Something went wrong"
          description={error}
          action={
            <button className="secondary-button" onClick={() => loadDashboard()}>
              Try again
            </button>
          }
        />
      ) : null}

      <section className="summary-grid" aria-label="Workspace summary">
        <div className="summary-card">
          <span>Active cases</span>
          <strong>{counts.cases}</strong>
        </div>
        <div className="summary-card">
          <span>Tracked jobs</span>
          <strong>{counts.jobs}</strong>
        </div>
        <div className="summary-card">
          <span>Recent logs</span>
          <strong>{counts.logs}</strong>
        </div>
      </section>

      <section className="workspace-grid">
        <CasesPanel cases={dashboard.cases} selectedCaseId={selectedCaseId} onSelectCase={selectCase} />
        <CaseDetailPanel
          caseItem={selectedCase}
          events={caseEvents}
          eventsLoading={eventsLoading}
          eventsError={eventsError}
          noteError={noteError}
          noteSaving={noteSaving}
          noteValue={noteValue}
          onNoteChange={updateNoteValue}
          onStatusChange={changeCaseStatus}
          onSubmitNote={submitNote}
        />
        <div className="sidebar-stack">
          <JobsPanel jobs={dashboard.jobs} busyJobId={busyJobId} onRetry={retryFailedJob} />
          <LogsPanel logs={dashboard.logs} />
        </div>
      </section>
    </main>
  );
}
