// Runs the /learn classroom's real Python pieces (public/learn/runner.py +
// requests.py) inside real Pyodide, outside a browser. Used by
// src/components/Learn/__tests__/runner.pyodide.test.js (Jest cannot load
// Pyodide in its own process, so the test talks to this one).
//
// Protocol: one JSON object per line on stdin
//   {"id": 1, "code": "...", "answers": ["Ada"], "httpReply": {...}}
// and one JSON object per line on stdout
//   {"id": 1, "report": {...}, "console": "...", "http": [...]}
// The first line printed is {"ready": true}.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { loadPyodide } = require("pyodide");

let out = "";
let answers = [];
let http = [];
let httpReply = {};

const pyodide = await loadPyodide({ indexURL: join(root, "node_modules/pyodide/") });
pyodide.registerJsModule("_learn_host", {
  write: (stream, text) => {
    out += stream === "stderr" ? `[err]${text}` : text;
  },
  read_line: async (prompt) => {
    out += prompt;
    const answer = answers.shift();
    out += `${answer === undefined ? "<stopped>" : answer}\n`;
    return answer === undefined ? null : answer;
  },
  http: (method, url, headersJson, body, timeout) => {
    http.push({ method, url, headers: JSON.parse(headersJson), body, timeout });
    return JSON.stringify(httpReply);
  },
});
pyodide.FS.mkdirTree("/learn");
pyodide.FS.writeFile("/learn/learn_runner.py", readFileSync(join(root, "public/learn/runner.py"), "utf8"));
pyodide.FS.writeFile("/learn/requests.py", readFileSync(join(root, "public/learn/requests.py"), "utf8"));
pyodide.runPython("import sys\nsys.path.insert(0, '/learn')\nimport learn_runner");
const runProgram = pyodide.runPython("learn_runner.run");

console.log(JSON.stringify({ ready: true }));
for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) continue;
  const job = JSON.parse(line);
  out = "";
  answers = [...(job.answers || [])];
  http = [];
  httpReply = job.httpReply || {};
  const report = JSON.parse(await runProgram(job.code));
  console.log(JSON.stringify({ id: job.id, report, console: out, http }));
}
