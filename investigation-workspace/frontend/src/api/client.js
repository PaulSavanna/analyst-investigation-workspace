const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8002/api/v1";
const TOKEN_STORAGE_KEY = "investigation-workspace.access-token";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function readAccessToken() {
  return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) || "";
}

export function getAccessToken() {
  return readAccessToken();
}

export function setAccessToken(token) {
  if (!token) {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    return;
  }
  window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAccessToken() {
  window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

async function parseResponse(response) {
  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    return response.json();
  }

  return response.text();
}

async function request(path, options = {}) {
  const token = options.skipAuth ? "" : readAccessToken();
  const headers = {
    Accept: "application/json",
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const payload = await parseResponse(response);

  if (!response.ok) {
    const message = typeof payload === "object" && payload !== null && "detail" in payload ? payload.detail : "Request failed.";
    if (response.status === 401) {
      clearAccessToken();
    }
    throw new ApiError(message, response.status);
  }

  return payload;
}

export async function login(username, password) {
  const payload = await request("/auth/login", {
    method: "POST",
    skipAuth: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  setAccessToken(payload.access_token);
  return payload;
}

export async function fetchDashboard({ signal } = {}) {
  const [session, cases, logs, jobs] = await Promise.all([
    request("/auth/me", { signal }),
    request("/cases", { signal }),
    request("/logs?limit=50", { signal }),
    request("/jobs", { signal }),
  ]);

  return { session, cases, logs, jobs };
}

export async function fetchCaseEvents(caseId, { signal } = {}) {
  return request(`/cases/${caseId}/events`, { signal });
}

export async function createCaseEvent(caseId, payload) {
  return request(`/cases/${caseId}/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function retryJob(jobId) {
  return request(`/jobs/${jobId}/retry`, { method: "POST" });
}

export async function updateCaseStatus(caseId, status) {
  return request(`/cases/${caseId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
}
