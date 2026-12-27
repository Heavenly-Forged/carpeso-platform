const rawBase = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8000"
).replace(/\/+$/, "");
const API_BASE = rawBase.endsWith("/api/v1") ? rawBase : `${rawBase}/api/v1`;
const TOKEN_KEY = "carpeso_access_token";

// These answer 401 for reasons other than an expired access token.
const NO_REFRESH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/verify-email",
  "/auth/resend-code",
  "/auth/refresh",
  "/auth/logout",
];

export class ApiError extends Error {
  /** status is 0 when the server could not be reached at all */
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }

  get isConnectionProblem() {
    return this.status === 0 || [502, 503, 504].includes(this.status);
  }
}

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

let sessionExpiredHandler = null;
export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
}

async function send(path, options) {
  const token = getAccessToken();
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    return await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: "include" });
  } catch {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new ApiError("Unable to connect. Please check your internet connection and try again.", 0);
    }
    throw new ApiError(
      "Unable to reach the CARPESO server. Please check your connection or try again in a moment.",
      0
    );
  }
}

async function toError(response) {
  if ([502, 503, 504].includes(response.status)) {
    return new ApiError(
      "The CARPESO server is temporarily unavailable. Please try again shortly.",
      response.status
    );
  }
  const data = await response.json().catch(() => ({}));
  const detail = Array.isArray(data.detail)
    ? data.detail.map((d) => d.msg.replace(/^Value error, /, "")).join(", ")
    : data.detail || "Something went wrong. Please try again.";
  return new ApiError(detail, response.status);
}

let refreshInFlight = null;

/** Exchange the refresh cookie for a new access token. Simultaneous callers share one request. */
export function refreshSession() {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const response = await send("/auth/refresh", { method: "POST" });
      if (!response.ok) throw await toError(response);
      const data = await response.json();
      setAccessToken(data.access_token);
      return data;
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function request(path, options) {
  const response = await send(path, options);
  if (response.ok) return response;

  if (response.status === 401 && getAccessToken() && !NO_REFRESH_PATHS.includes(path)) {
    try {
      await refreshSession();
    } catch (err) {
      if (err.status === 401) {
        setAccessToken(null);
        sessionExpiredHandler?.();
        throw new ApiError("Your session has expired. Please sign in again.", 401);
      }
      throw err;
    }
    const retried = await send(path, options);
    if (retried.ok) return retried;
    throw await toError(retried);
  }

  throw await toError(response);
}

export async function apiRequest(path, options = {}) {
  const response = await request(path, options);
  if (response.status === 204) return null;
  return response.json().catch(() => ({}));
}

/** Download a protected file, such as a payment receipt. */
export async function apiBlob(path) {
  const response = await request(path, {});
  return response.blob();
}
