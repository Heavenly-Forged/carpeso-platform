const rawBase = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const API_BASE = rawBase.endsWith("/api/v1") ? rawBase : `${rawBase}/api/v1`;
const TOKEN_KEY = "carpeso_access_token";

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

export function clearAccessToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest(path, options = {}) {
  const token = getAccessToken();
  const headers = {
    ...(options.headers || {}),
  };

  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new Error("Unable to connect. Please check your internet connection and try again.");
    }
    throw new Error(
      "Unable to reach the CARPESO server. Please check your connection or try again in a moment."
    );
  }

  if (response.status === 204) {
    return null;
  }

  if ([502, 503, 504].includes(response.status)) {
    throw new Error("The CARPESO server is temporarily unavailable. Please try again shortly.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((d) => d.msg).join(", ")
      : data.detail || "Something went wrong. Please try again.";
    throw new Error(detail);
  }

  return data;
}
