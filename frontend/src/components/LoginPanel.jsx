export default function LoginPanel({ credentials, onChange, onSubmit, loading, error }) {
  return (
    <section className="auth-shell">
      <div className="auth-card">
        <p className="eyebrow">Demo access</p>
        <h1>Investigation Workspace</h1>
        <p className="hero__copy auth-copy">
          Sign in to review active cases, inspect diagnostics, manage case timelines, and retry failed jobs from one dashboard.
        </p>
        <form className="auth-form" onSubmit={onSubmit}>
          <label>
            <span>Username</span>
            <input autoComplete="username" name="username" value={credentials.username} onChange={onChange} placeholder="analyst" />
          </label>
          <label>
            <span>Password</span>
            <input autoComplete="current-password" name="password" type="password" value={credentials.password} onChange={onChange} placeholder="change-me" />
          </label>
          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? "Signing in…" : "Open workspace"}
          </button>
        </form>
        {error ? <p className="auth-error">{error}</p> : null}
      </div>
    </section>
  );
}
