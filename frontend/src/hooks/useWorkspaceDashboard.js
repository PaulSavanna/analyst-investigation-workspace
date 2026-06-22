import { useCallback, useEffect, useMemo, useState } from "react";

import {
  ApiError,
  clearAccessToken,
  createCaseEvent,
  fetchCaseEvents,
  fetchDashboard,
  getAccessToken,
  login,
  retryJob,
  updateCaseStatus,
} from "../api/client.js";
import { sortJobs } from "../utils/format.js";

const initialDashboard = {
  cases: [],
  logs: [],
  jobs: [],
};

const initialSession = {
  username: "",
  environment: "",
  demo_mode: false,
};

const initialCredentials = {
  username: "analyst",
  password: "change-me",
};

export default function useWorkspaceDashboard() {
  const [dashboard, setDashboard] = useState(initialDashboard);
  const [session, setSession] = useState(initialSession);
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState(Boolean(getAccessToken()));
  const [credentials, setCredentials] = useState(initialCredentials);
  const [error, setError] = useState("");
  const [authError, setAuthError] = useState("");
  const [busyJobId, setBusyJobId] = useState(null);
  const [selectedCaseId, setSelectedCaseId] = useState(null);
  const [caseEvents, setCaseEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState("");
  const [noteValue, setNoteValue] = useState("");
  const [noteError, setNoteError] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);

  const handleUnauthorized = useCallback(() => {
    clearAccessToken();
    setAuthenticated(false);
    setDashboard(initialDashboard);
    setSession(initialSession);
    setSelectedCaseId(null);
    setCaseEvents([]);
    setError("");
    setEventsError("");
    setNoteError("");
    setAuthError("Your session expired. Sign in again to continue.");
  }, []);

  const loadDashboard = useCallback(
    async (signal) => {
      if (!getAccessToken()) {
        setAuthenticated(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const data = await fetchDashboard({ signal });
        setDashboard({
          cases: data.cases,
          logs: data.logs,
          jobs: sortJobs(data.jobs),
        });
        setSession(data.session);
        setSelectedCaseId((current) => {
          if (data.cases.length === 0) {
            return null;
          }
          return current && data.cases.some((entry) => entry.id === current) ? current : data.cases[0].id;
        });
        setAuthenticated(true);
      } catch (loadError) {
        if (loadError.name === "AbortError") {
          return;
        }

        if (loadError instanceof ApiError && loadError.status === 401) {
          handleUnauthorized();
        } else {
          setError(loadError instanceof ApiError ? loadError.message : "Unable to load workspace data.");
        }
      } finally {
        setLoading(false);
      }
    },
    [handleUnauthorized],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  useEffect(() => {
    if (!authenticated || !selectedCaseId) {
      setCaseEvents([]);
      setEventsLoading(false);
      setEventsError("");
      return;
    }

    const controller = new AbortController();

    async function loadCaseEvents() {
      setEventsLoading(true);
      setEventsError("");

      try {
        const payload = await fetchCaseEvents(selectedCaseId, { signal: controller.signal });
        setCaseEvents(payload);
      } catch (loadError) {
        if (loadError.name === "AbortError") {
          return;
        }

        if (loadError instanceof ApiError && loadError.status === 401) {
          handleUnauthorized();
        } else {
          setEventsError(loadError instanceof ApiError ? loadError.message : "Unable to load case events.");
        }
      } finally {
        setEventsLoading(false);
      }
    }

    loadCaseEvents();
    return () => controller.abort();
  }, [authenticated, handleUnauthorized, selectedCaseId]);

  const updateCredentials = useCallback((event) => {
    const { name, value } = event.target;
    setCredentials((current) => ({ ...current, [name]: value }));
  }, []);

  const signIn = useCallback(
    async (event) => {
      event.preventDefault();
      setAuthLoading(true);
      setAuthError("");

      try {
        await login(credentials.username.trim(), credentials.password);
        setAuthenticated(true);
        await loadDashboard();
      } catch (loginError) {
        setAuthError(loginError instanceof ApiError ? loginError.message : "Unable to sign in.");
      } finally {
        setAuthLoading(false);
      }
    },
    [credentials.password, credentials.username, loadDashboard],
  );

  const signOut = useCallback(() => {
    clearAccessToken();
    setAuthenticated(false);
    setDashboard(initialDashboard);
    setSession(initialSession);
    setSelectedCaseId(null);
    setCaseEvents([]);
    setError("");
    setEventsError("");
    setNoteError("");
    setAuthError("");
  }, []);

  const changeCaseStatus = useCallback(
    async (caseId, status) => {
      try {
        const updated = await updateCaseStatus(caseId, status);
        setDashboard((current) => ({
          ...current,
          cases: current.cases.map((entry) => (entry.id === updated.id ? updated : entry)),
        }));
      } catch (updateError) {
        if (updateError instanceof ApiError && updateError.status === 401) {
          handleUnauthorized();
        } else {
          setError(updateError instanceof ApiError ? updateError.message : "Unable to update the case.");
        }
      }
    },
    [handleUnauthorized],
  );

  const retryFailedJob = useCallback(
    async (jobId) => {
      setBusyJobId(jobId);
      setError("");

      try {
        const updatedJob = await retryJob(jobId);
        setDashboard((current) => ({
          ...current,
          jobs: sortJobs(current.jobs.map((job) => (job.id === updatedJob.id ? updatedJob : job))),
        }));
      } catch (retryError) {
        if (retryError instanceof ApiError && retryError.status === 401) {
          handleUnauthorized();
        } else {
          setError(retryError instanceof ApiError ? retryError.message : "Unable to retry the selected job.");
        }
      } finally {
        setBusyJobId(null);
      }
    },
    [handleUnauthorized],
  );

  const selectCase = useCallback((caseId) => {
    setSelectedCaseId(caseId);
    setEventsError("");
    setNoteError("");
    setNoteValue("");
  }, []);

  const updateNoteValue = useCallback((event) => {
    setNoteValue(event.target.value);
  }, []);

  const submitNote = useCallback(
    async (event) => {
      event.preventDefault();
      if (!selectedCaseId) {
        return;
      }

      setNoteSaving(true);
      setNoteError("");

      try {
        const created = await createCaseEvent(selectedCaseId, {
          event_type: "analyst_note",
          details: noteValue,
        });
        setCaseEvents((current) => [created, ...current]);
        setNoteValue("");
      } catch (createError) {
        if (createError instanceof ApiError && createError.status === 401) {
          handleUnauthorized();
        } else {
          setNoteError(createError instanceof ApiError ? createError.message : "Unable to add a case note.");
        }
      } finally {
        setNoteSaving(false);
      }
    },
    [handleUnauthorized, noteValue, selectedCaseId],
  );

  const selectedCase = useMemo(
    () => dashboard.cases.find((item) => item.id === selectedCaseId) ?? null,
    [dashboard.cases, selectedCaseId],
  );

  const counts = useMemo(
    () => ({
      cases: dashboard.cases.length,
      jobs: dashboard.jobs.length,
      logs: dashboard.logs.length,
    }),
    [dashboard],
  );

  return {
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
  };
}
