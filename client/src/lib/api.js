// Local development uses Vite’s same-origin proxy to the hosted API.
const rawBase = (import.meta.env.DEV ? "" : (import.meta.env.VITE_API_URL ?? "https://zyrava-server.onrender.com")).trim().replace(/\/$/, "");

function resolveBase() {
  if (!rawBase) return "/api/admin";
  if (rawBase.endsWith("/api/admin")) return rawBase;
  if (rawBase.endsWith("/api")) return `${rawBase}/admin`;
  return `${rawBase}/api/admin`;
}

const BASE = resolveBase();
const TOKEN_KEY = "zyrava_admin_token";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function userMessage(error, fallback = "Please try again in a moment.") {
  return error instanceof ApiError ? error.message : fallback;
}

function requestFailure(path, status) {
  if (status === 401) return new ApiError(path === "/auth/login"
    ? "Check your email and password." : "Your session has expired. Sign in again.", status);
  if (status === 403) return new ApiError("You don’t have permission to do that.", status);
  if (status === 404) return new ApiError("This item is no longer available. Refresh the page.", status);
  if (status === 409) return new ApiError("Something changed. Refresh the page and try again.", status);
  if (status === 413) return new ApiError("Please choose a smaller image.", status);
  if (status === 429) return new ApiError("Too many attempts. Wait a moment before trying again.", status);
  if (status === 400 || status === 422) return new ApiError("Check your entries and try again.", status);
  if (path === "/auth/login") return new ApiError("Sign-in is temporarily unavailable. Please try again later.", status);
  return new ApiError("We couldn’t complete that request. Please try again in a moment.", status);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function queryString(params) {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "" || (key !== "q" && value === "all")) continue;
    search.set(key, String(value));
  }
  const value = search.toString();
  return value ? `?${value}` : "";
}

export async function request(path, options = {}) {
  const { method = "GET", body, params, signal } = options;
  const token = getToken();
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${BASE}${path}${queryString(params)}`, {
      method,
      redirect: "error",
      cache: "no-store",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ApiError("Check your connection and try again.", 0);
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/login")) {
      clearToken();
      window.dispatchEvent(new Event("zyrava:unauthorized"));
    }
    const failure = requestFailure(path, response.status);
    const mailRequest = path === "/otp-requests/check" || /\/welcome-email(?:\/check)?$/.test(path);
    if (mailRequest && [502, 503].includes(response.status) && typeof data?.mailIssue === "string") {
      failure.mailIssue = data.mailIssue;
    }
    throw failure;
  }
  if (!data || data.error) throw requestFailure(path, 502);

  return data;
}

export const api = {
  get: (path, options) => request(path, { ...options, method: "GET" }),
  post: (path, body, options) => request(path, { ...options, method: "POST", body }),
  del: (path, body, options) => request(path, { ...options, method: "DELETE", body }),
};
