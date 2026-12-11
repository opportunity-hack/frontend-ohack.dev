/* eslint-disable no-restricted-globals */
/*
 * /learn classroom — the Web Worker that runs a student's Python with Pyodide.
 *
 * Why a worker served from public/ (and not bundled): the page stays responsive
 * while Python runs, "Stop" can end a stuck program by ending the worker, and a
 * worker may make a synchronous HTTP request — which lets the lesson's
 * `requests.post(...)` look and behave like ordinary Python (no `await`).
 * Everything is loaded from this site's own files; nothing comes from a CDN.
 *
 * Messages from the page:  {type:"init", pyodideUrl, assetsUrl, version, apiBase}
 *                          {type:"run", code, token}
 *                          {type:"input", value}
 * Messages to the page:    loading / ready / fatal / stdout / stderr /
 *                          input-request / api / done
 */

var pyodide = null;
var runProgram = null;
var pendingInput = null;
var config = { apiBase: "" };
var classToken = null;

var BUSY_RETRY_BUDGET_MS = 25000;
var MAX_RETRY_AFTER_SECONDS = 5;

function post(message) {
  self.postMessage(message);
}

function isClassApi(url) {
  return Boolean(config.apiBase) && url.indexOf(config.apiBase + "/api/learn/") === 0;
}

function pause(ms) {
  // No timers are available in the middle of a synchronous call, and
  // SharedArrayBuffer (Atomics.wait) needs headers this site does not send.
  var end = Date.now() + ms;
  while (Date.now() < end) {
    /* wait */
  }
}

function parseHeaders(raw) {
  var headers = {};
  String(raw || "")
    .trim()
    .split(/[\r\n]+/)
    .forEach(function (line) {
      var at = line.indexOf(":");
      if (at > 0) headers[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
    });
  return headers;
}

function sendOnce(method, url, headers, body, timeoutMs) {
  var xhr = new XMLHttpRequest();
  xhr.open(method, url, false); // synchronous: fine inside a worker
  try {
    xhr.timeout = timeoutMs;
  } catch (e) {
    /* some browsers refuse a timeout on a synchronous request */
  }
  Object.keys(headers).forEach(function (name) {
    xhr.setRequestHeader(name, headers[name]);
  });
  try {
    xhr.send(body == null ? null : body);
  } catch (e) {
    return { error: e && e.name === "TimeoutError" ? "timeout" : "network" };
  }
  if (xhr.status === 0) return { error: "network" };
  return {
    status: xhr.status,
    text: xhr.responseText || "",
    headers: parseHeaders(xhr.getAllResponseHeaders()),
  };
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

function reportApiResult(result) {
  if (result.error) {
    post({ type: "api", ok: false, status: 0, code: result.error });
    return;
  }
  var data = safeJson(result.text) || {};
  var ok = result.status >= 200 && result.status < 300;
  post({
    type: "api",
    ok: ok,
    status: result.status,
    code: ok ? null : data.error || "error",
    message: ok ? null : data.message || null,
    story: ok && typeof data.story === "string" ? data.story : null,
  });
}

function httpRequest(method, url, headersJson, body, timeoutSeconds) {
  var headers = safeJson(headersJson) || {};
  var timeoutMs = Math.max(1000, Math.round((Number(timeoutSeconds) || 30) * 1000));
  var classApi = isClassApi(url);
  if (classApi && classToken) headers.Authorization = "Bearer " + classToken;

  var started = Date.now();
  var result = sendOnce(method, url, headers, body, timeoutMs);
  // When the whole class presses Run at once the server answers "busy, try
  // again in a moment". Wait and try again so the student just sees a pause.
  // (The wait comes from the response body: a cross-origin page cannot read
  // the Retry-After header.)
  while (classApi && result.status === 429 && Date.now() - started < BUSY_RETRY_BUDGET_MS) {
    var info = safeJson(result.text) || {};
    if (info.error !== "busy") break;
    var wait = Number(info.retry_after) > 0 ? Number(info.retry_after) : 2;
    pause(Math.min(wait, MAX_RETRY_AFTER_SECONDS) * 1000 + Math.floor(Math.random() * 400));
    result = sendOnce(method, url, headers, body, timeoutMs);
  }
  if (classApi) reportApiResult(result);
  return JSON.stringify(result);
}

// Output is sent in small batches so a program that prints in a tight loop
// cannot flood the page with thousands of messages.
var outputBuffer = [];
var lastFlush = 0;

function flushOutput() {
  if (outputBuffer.length) {
    post({ type: "output", items: outputBuffer });
    outputBuffer = [];
  }
  lastFlush = Date.now();
}

var host = {
  write: function (stream, text) {
    outputBuffer.push([stream === "stderr" ? "err" : "out", String(text)]);
    if (outputBuffer.length >= 200 || Date.now() - lastFlush > 40) flushOutput();
  },
  read_line: function (prompt) {
    flushOutput();
    return new Promise(function (resolve) {
      pendingInput = resolve;
      post({ type: "input-request", prompt: String(prompt || "") });
    });
  },
  http: function (method, url, headersJson, body, timeoutSeconds) {
    flushOutput(); // show "Asking the AI..." before the call starts waiting
    return httpRequest(method, url, headersJson, body, timeoutSeconds);
  },
};

function fetchText(url) {
  return fetch(url).then(function (res) {
    if (!res.ok) throw new Error("Could not load " + url + " (" + res.status + ")");
    return res.text();
  });
}

function boot(settings) {
  config = { apiBase: String(settings.apiBase || "").replace(/\/+$/, "") };
  var suffix = settings.version ? "?v=" + encodeURIComponent(settings.version) : "";
  Promise.resolve()
    .then(function () {
      post({ type: "loading", stage: "download" });
      importScripts(settings.pyodideUrl + "pyodide.js");
      return self.loadPyodide({ indexURL: settings.pyodideUrl });
    })
    .then(function (instance) {
      pyodide = instance;
      post({ type: "loading", stage: "setup" });
      pyodide.registerJsModule("_learn_host", host);
      return Promise.all([
        fetchText(settings.assetsUrl + "runner.py" + suffix),
        fetchText(settings.assetsUrl + "requests.py" + suffix),
      ]);
    })
    .then(function (sources) {
      pyodide.FS.mkdirTree("/learn");
      pyodide.FS.writeFile("/learn/learn_runner.py", sources[0]);
      pyodide.FS.writeFile("/learn/requests.py", sources[1]);
      pyodide.runPython("import sys\nsys.path.insert(0, '/learn')\nimport learn_runner");
      runProgram = pyodide.runPython("learn_runner.run");
      post({ type: "ready" });
    })
    .catch(function (error) {
      post({ type: "fatal", message: String((error && error.message) || error) });
    });
}

function run(code, token) {
  classToken = token || null;
  if (!runProgram) {
    post({ type: "done", report: { ok: false, error: { type: "NotReady", line: null }, names: [] } });
    return;
  }
  Promise.resolve()
    .then(function () {
      return runProgram(String(code));
    })
    .then(function (reportJson) {
      flushOutput();
      post({ type: "done", report: safeJson(String(reportJson)) || { ok: false, error: null, names: [] } });
    })
    .catch(function () {
      flushOutput();
      post({ type: "done", report: { ok: false, error: { type: "InternalError", line: null }, names: [] } });
    });
}

self.onmessage = function (event) {
  var message = event.data || {};
  if (message.type === "init") boot(message);
  else if (message.type === "run") run(message.code, message.token);
  else if (message.type === "input" && pendingInput) {
    var resolve = pendingInput;
    pendingInput = null;
    resolve(message.value == null ? null : String(message.value));
  }
};
