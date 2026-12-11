// What the /learn classroom keeps in the browser, and for how long.
//
// sessionStorage on purpose: school laptops are shared between class periods,
// so closing the tab must forget the student (name, class token, code).
const SESSION_KEY = "ohack.learn.session";
const workKey = (lesson) => `ohack.learn.work.${lesson}`;
const EXPIRY_MARGIN_MS = 60 * 1000;

function read(key) {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

function write(key, value) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    /* storage full or blocked: the lesson still works, it just won't survive a refresh */
  }
}

function remove(key) {
  try {
    window.sessionStorage.removeItem(key);
  } catch (err) {
    /* nothing to do */
  }
}

export function isSessionLive(session, now = Date.now()) {
  if (!session || !session.token || !session.lesson) return false;
  const expires = Date.parse(session.expiresAt);
  return Number.isFinite(expires) && expires - EXPIRY_MARGIN_MS > now;
}

/** `{token, expiresAt, event, lesson, firstName}` or null when absent/expired. */
export function loadSession() {
  const session = read(SESSION_KEY);
  return isSessionLive(session) ? session : null;
}

export function saveSession(apiResult) {
  const session = {
    token: apiResult.token,
    expiresAt: apiResult.expires_at,
    event: apiResult.event,
    lesson: apiResult.lesson,
    firstName: apiResult.first_name,
  };
  write(SESSION_KEY, session);
  return session;
}

export const clearSession = () => remove(SESSION_KEY);

/** `{code, earned, runs, levelAt}` for one lesson, or null. */
export const loadWork = (lesson) => read(workKey(lesson));
export const saveWork = (lesson, work) => write(workKey(lesson), work);
export const clearWork = (lesson) => remove(workKey(lesson));
