import { useCallback, useEffect, useRef } from "react";
import { learnErrorCode, sendProgress } from "../../lib/learnApi";

const MIN_GAP_MS = 2500; // at most ~24 sends a minute (the server allows 30)
const KEEP_ALIVE_MS = 20000; // the teacher's view counts a student "active" for 45s

/**
 * Tells the teacher's live view where this student is: on every change
 * (level, running/answering/error, raised hand) and every 20 seconds while the
 * tab is visible. Sends first name-free, code-free facts only — see
 * `_clean_progress` in the backend for the exact allowlist.
 *
 * The token is read through a ref and effects key on its PRESENCE, so nothing
 * re-fires when the object identity changes. `onRejected(code)` is called when
 * the server says the class token ended or the activity was turned off.
 */
export function useLearnProgress({ token, snapshot, levelAt, onRejected }) {
  const tokenRef = useRef(token);
  const snapshotRef = useRef(snapshot);
  const levelAtRef = useRef(levelAt);
  const onRejectedRef = useRef(onRejected);
  const lastSentRef = useRef(0);
  tokenRef.current = token;
  snapshotRef.current = snapshot;
  levelAtRef.current = levelAt;
  onRejectedRef.current = onRejected;

  const send = useCallback(async () => {
    if (!tokenRef.current) return;
    lastSentRef.current = Date.now();
    const stuck = Math.max(0, Math.round((Date.now() - (levelAtRef.current || Date.now())) / 1000));
    try {
      await sendProgress(tokenRef.current, { ...snapshotRef.current, stuck_seconds: stuck });
    } catch (err) {
      const code = learnErrorCode(err);
      if ((err && err.status === 401) || code === "disabled") {
        if (onRejectedRef.current) onRejectedRef.current(code);
      }
      // Anything else (offline, busy server) is fine: the next send catches up.
    }
  }, []);

  const hasToken = Boolean(token);
  const fingerprint = JSON.stringify(snapshot);

  useEffect(() => {
    if (!hasToken) return undefined;
    const wait = Math.max(0, MIN_GAP_MS - (Date.now() - lastSentRef.current));
    const timer = setTimeout(send, wait);
    return () => clearTimeout(timer);
  }, [hasToken, fingerprint, send]);

  useEffect(() => {
    if (!hasToken) return undefined;
    const visible = () => typeof document === "undefined" || document.visibilityState === "visible";
    const tick = () => {
      if (visible() && Date.now() - lastSentRef.current >= KEEP_ALIVE_MS - 1000) send();
    };
    const timer = setInterval(tick, KEEP_ALIVE_MS);
    const onVisible = () => {
      if (visible() && Date.now() - lastSentRef.current >= 5000) send();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [hasToken, send]);
}
