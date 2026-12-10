import { useCallback, useEffect, useRef, useState } from "react";
import { LEARN_API_BASE } from "../../../lib/learnApi";

// Bump when public/learn/{worker.js,runner.py,requests.py} change, so browsers
// that cached the old files fetch the new ones.
export const LEARN_ASSET_VERSION = "2026-12-09-1";
export const PYODIDE_VERSION = "0.29.5";

const MAX_OUTPUT_CHARS = 60000;
const MAX_ANSWER_CHARS = 500;

/** Append console items, merging neighbours of the same kind and trimming the oldest. */
export function appendOutput(entries, items) {
  const next = entries.slice();
  items.forEach(([kind, text]) => {
    if (!text) return;
    const last = next[next.length - 1];
    if (last && last.kind === kind) next[next.length - 1] = { kind, text: last.text + text };
    else next.push({ kind, text });
  });
  let total = next.reduce((sum, e) => sum + e.text.length, 0);
  while (total > MAX_OUTPUT_CHARS && next.length > 1) {
    total -= next.shift().text.length;
  }
  return next;
}

/**
 * Runs Python in a Web Worker (public/learn/worker.js + Pyodide).
 *
 * status: "idle" (not started) | "loading" | "ready" | "running" | "answering" | "failed"
 * `onDone(report, {stopped})` and `onApi(message)` are read through refs, so
 * inline closures are fine.
 */
export function usePythonRunner({ enabled, onDone, onApi }) {
  const [status, setStatus] = useState("idle");
  const [output, setOutput] = useState([]);
  const [inputPrompt, setInputPrompt] = useState(null);
  const [loadError, setLoadError] = useState("");
  const workerRef = useRef(null);
  const onDoneRef = useRef(onDone);
  const onApiRef = useRef(onApi);
  onDoneRef.current = onDone;
  onApiRef.current = onApi;

  const boot = useCallback(() => {
    if (typeof Worker === "undefined") {
      setStatus("failed");
      setLoadError("This browser can't run Python here. Try Chrome, Edge, Firefox or Safari.");
      return;
    }
    setStatus("loading");
    setLoadError("");
    const worker = new Worker(`/learn/worker.js?v=${LEARN_ASSET_VERSION}`);
    workerRef.current = worker;
    worker.onmessage = (event) => {
      if (workerRef.current !== worker) return; // a stopped worker's late message
      const message = event.data || {};
      if (message.type === "ready") setStatus("ready");
      else if (message.type === "fatal") {
        setStatus("failed");
        setLoadError("Python didn't finish loading. Check the internet connection and try again.");
      } else if (message.type === "output") {
        setOutput((prev) => appendOutput(prev, message.items || []));
      } else if (message.type === "input-request") {
        setInputPrompt(message.prompt || "");
        setStatus("answering");
      } else if (message.type === "api") {
        if (onApiRef.current) onApiRef.current(message);
      } else if (message.type === "done") {
        setInputPrompt(null);
        setStatus("ready");
        if (onDoneRef.current) onDoneRef.current(message.report || null, { stopped: false });
      }
    };
    worker.onerror = () => {
      if (workerRef.current !== worker) return;
      setStatus("failed");
      setLoadError("Python didn't finish loading. Check the internet connection and try again.");
    };
    worker.postMessage({
      type: "init",
      pyodideUrl: `/pyodide/${PYODIDE_VERSION}/`,
      assetsUrl: "/learn/",
      version: LEARN_ASSET_VERSION,
      apiBase: LEARN_API_BASE,
    });
  }, []);

  const shutdown = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    boot();
    return shutdown;
  }, [enabled, boot, shutdown]);

  const run = useCallback((code, token) => {
    if (!workerRef.current) return false;
    setOutput([]);
    setInputPrompt(null);
    setStatus("running");
    workerRef.current.postMessage({ type: "run", code, token });
    return true;
  }, []);

  const submitInput = useCallback((value) => {
    if (!workerRef.current) return;
    const answer = String(value == null ? "" : value).slice(0, MAX_ANSWER_CHARS);
    setOutput((prev) =>
      appendOutput(prev, [
        ["out", inputPromptRef.current || ""],
        ["in", `${answer}\n`],
      ])
    );
    setInputPrompt(null);
    setStatus("running");
    workerRef.current.postMessage({ type: "input", value: answer });
  }, []);

  // The prompt text is echoed into the console when the answer is sent.
  const inputPromptRef = useRef(null);
  inputPromptRef.current = inputPrompt;

  /** Stop a running program: end the worker and start a fresh one. */
  const stop = useCallback(() => {
    shutdown();
    setInputPrompt(null);
    setOutput((prev) => appendOutput(prev, [["note", "\nStopped.\n"]]));
    if (onDoneRef.current) onDoneRef.current(null, { stopped: true });
    boot();
  }, [boot, shutdown]);

  const retryLoad = useCallback(() => {
    shutdown();
    boot();
  }, [boot, shutdown]);

  const clearOutput = useCallback(() => setOutput([]), []);

  return { status, output, inputPrompt, loadError, run, submitInput, stop, retryLoad, clearOutput };
}
