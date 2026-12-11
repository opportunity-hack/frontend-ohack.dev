# /learn — Python in the browser

These three files run students' Python on ohack.dev/learn. They are plain static files on
purpose: a Web Worker cannot use the app's bundle.

| File | What it does |
|---|---|
| `worker.js` | Classic Web Worker. Loads Pyodide from `/pyodide/<version>/` (this site, no CDN), runs one program at a time, batches console output, and is the only place the class token is attached — and only to `<api>/api/learn/` URLs. Retries a `busy` answer quietly. |
| `runner.py` | Runs the student's program: rewrites `input(...)` so it can wait for the page's text box (students still write plain `input()`), gives every Run fresh variables, trims tracebacks to the student's own lines, and reports `{ok, error: {type, line}, names}` — variable NAMES only, never values. |
| `requests.py` | A small stand-in for the `requests` library (`get`, `post`, `Response.json()`, `raise_for_status()`, the usual exceptions) over a synchronous XHR, so a lesson can show a real, ordinary `requests.post(...)`. |

**Pyodide itself is not in git.** `scripts/copy-pyodide.mjs` copies the pinned build from
`node_modules/pyodide` to `public/pyodide/0.29.5/` before `npm run dev` and `npm run build`.
The version is pinned exactly: later Pyodide releases dropped the classic-worker build.
Changing the version = `package.json`, `PYODIDE_VERSION` in
`src/components/Learn/PythonIde/usePythonRunner.js`, and a re-test.

After editing any file here, bump `LEARN_ASSET_VERSION` in `usePythonRunner.js` (browsers
cache these) and run `npx jest src/components/Learn` — `runner.pyodide.test.js` runs the
real lesson in real Pyodide through `scripts/learn-python-harness.mjs`.

Lessons live in `src/components/Learn/lessons/`. The backend half is `api/learn/` in
backend-ohack.dev (passcode check, AI call, teacher's class list, off switch).
