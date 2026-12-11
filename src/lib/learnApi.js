// The ONE client for the backend's /api/learn routes (the /learn classroom).
//
// Student calls carry no OHack login. `joinClass` trades the class passcode for
// a short-lived class token; `sendProgress` sends that token as
// `Authorization: Bearer` (the student's own Python call to /ai/generate gets
// the same header added by public/learn/worker.js). Admin calls take the
// PropelAuth access token + org id.
//
// Every failure throws ApiError{status, body}; body is `{error, message}`.
// A failed request is never a "no": callers render a Retry, not "class is off".
import { ApiError } from "./teamDashboardApi";

export const LEARN_API_BASE = (process.env.NEXT_PUBLIC_API_SERVER_URL || "").replace(/\/+$/, "");

/** The address a lesson's `requests.post(API_URL, ...)` goes to. */
export const LEARN_GENERATE_URL = `${LEARN_API_BASE}/api/learn/ai/generate`;

const DEFAULT_TIMEOUT_MS = 15000;

async function request(path, { method = "GET", body, bearer, orgId, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  if (orgId) headers["X-Org-Id"] = orgId;

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  let res;
  try {
    res = await fetch(`${LEARN_API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller ? controller.signal : undefined,
    });
  } catch (err) {
    throw new ApiError(0, { error: "network", message: "" });
  } finally {
    if (timer) clearTimeout(timer);
  }
  let data = null;
  try {
    data = await res.json();
  } catch (err) {
    data = null;
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const learnErrorCode = (err) => (err && err.body && err.body.error) || null;

/** The backend's own friendly sentence when it sent one, else `fallback`. */
export const learnErrorMessage = (err, fallback) =>
  (err && err.body && err.body.message) || fallback;

// --- students ---------------------------------------------------------------

export const getLearnStatus = () => request("/api/learn/status", { timeoutMs: 8000 });

export const joinClass = ({ firstName, passcode }) =>
  request("/api/learn/unlock", { method: "POST", body: { first_name: firstName, passcode } });

export const sendProgress = (token, fields) =>
  request("/api/learn/progress", { method: "POST", body: fields, bearer: token, timeoutMs: 8000 });

// --- teacher (volunteer.admin) ----------------------------------------------

const admin = ({ accessToken, orgId }) => ({ bearer: accessToken, orgId });

export const getLearnConfig = (auth) => request("/api/learn/admin/config", admin(auth));

export const getRoster = (event, auth) =>
  request(`/api/learn/admin/roster?event=${encodeURIComponent(event)}`, {
    ...admin(auth),
    timeoutMs: 8000,
  });

export const clearRoster = (event, auth) =>
  request("/api/learn/admin/roster/clear", { method: "POST", body: { event }, ...admin(auth) });

export const setKillSwitch = (disabled, auth) =>
  request("/api/learn/admin/kill-switch", { method: "POST", body: { disabled }, ...admin(auth) });

// Setting a class up — all from /admin/learn, no server secrets to edit. Each
// call answers with the fresh settings (`getLearnConfig` shape).

/** Add a class (no `slug`) or change one. A blank passcode on an edit keeps the current one. */
export const saveClass = ({ slug, name, lesson, passcode }, auth) =>
  request("/api/learn/admin/classes", {
    method: "POST",
    body: { ...(slug ? { slug } : {}), name, lesson, ...(passcode ? { passcode } : {}) },
    ...admin(auth),
  });

export const deleteClass = (slug, auth) =>
  request("/api/learn/admin/classes/delete", { method: "POST", body: { slug }, ...admin(auth) });

export const endAllSessions = (auth) =>
  request("/api/learn/admin/sessions/end", { method: "POST", body: {}, ...admin(auth) });

export const setLearnModels = (models, auth) =>
  request("/api/learn/admin/models", { method: "POST", body: { models }, ...admin(auth) });

/** Asks the AI gateway for a key with a spending limit; can take a while. */
export const createGatewayKey = (budget, auth) =>
  request("/api/learn/admin/gateway-key", {
    method: "POST",
    body: { budget },
    ...admin(auth),
    timeoutMs: 45000,
  });

export const getGatewayUsage = (auth) => request("/api/learn/admin/gateway-key/usage", admin(auth));

/** One real story per model, one after another — allow a minute. */
export const testLearnAi = (auth) =>
  request("/api/learn/admin/ai-test", { method: "POST", body: {}, ...admin(auth), timeoutMs: 70000 });
