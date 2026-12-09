# Problem statement: Passcode-gated Python IDE on ohack.dev for the Funny Story Generator

## For
Claude Fable 5.2, implementing in code. Work in the `frontend-ohack.dev` and `backend-ohack.dev` repos, on `develop`, and open PRs against `develop`.

## Background
Coding in Color's Day of Compute is Friday Dec 11, 2026, at Phoenix College. Greg leads two 40-minute Funny Story Generator sessions (10:55 AM and 11:40 AM, PC Library Room 021, about 20 high school students each). The lesson is "Mini Name in a Book": a 167-line Python program in which students answer prompts (hero name, hometown, hobby, sidekick, theme), the code builds an AI prompt from their answers, and a real AI model writes their story.

The current lesson runs the Python in Kodewick (`kodewick.com/en/compiler/python/`, no login) and does the AI step by pasting the printed prompt into Duck.ai chat. That works, and it is what Friday runs on. But on Dec 9, 2026, a live test verified that Kodewick blocks ALL network access from Python code: `urllib` and `requests` are not importable, and Kodewick's own page lists "The network (requests, sockets)" under "Not yet". So no real API call can happen inside Kodewick, and Duck.ai is only a manual paste step.

Greg's requirement for this build: the lesson must include a REAL API call as part of the work the students do. This build exists because of that requirement. It is a passcode-gated Python IDE on ohack.dev: no accounts, no login, a shared event passcode unlocks it, and the IDE allows network calls, so the workshop's real API call works for middle and high school students on classroom computers.

## Current state (verified in code, Dec 9, 2026)

- Frontend is Next.js 16.1.6, React 18.3.1, MUI, pages router (`frontend-ohack.dev` @ `db3b8b765`, branch `fix/completion-deployed-p0`; `develop` was @ `1a4a00639` on Dec 1). The frontend calls the backend through `NEXT_PUBLIC_API_SERVER_URL` (`src/lib/*Api.js`). There is no code editor, no Pyodide, no WASM, and no code-execution feature anywhere in the codebase today. There is no Monaco, CodeMirror, or Prism dependency in `package.json`.
- Backend is a Flask app (`backend-ohack.dev` @ `80cd7b4`, branch `fix/completion-deployed-p0`; `develop` was @ `4a78598` on Dec 1). API code lives in `api/`, services in `services/`.
- The backend already has a no-login POST precedent: `POST /api/messages/npo/submit-application` (`api/messages/messages_views.py:189-196`) is explicitly unauthenticated and uses Google reCAPTCHA to prevent abuse. The new proxy endpoint follows this pattern.
- The backend already has rate limiting: `api/contact/contact_service.py:15-16` uses `@RateLimiter(max_calls=5, period=60)`, and `api/exception_views.py:39-52` maps `RateLimitException` to a 429 with `Retry-After`. Reuse this pattern; do not invent a new one.
- The codebase already has a passcode pattern, and it is the WRONG one to copy: `src/components/ApplicationForm/AccessCodeForm.js` compares the passcode client-side, and its own comment says it is "a nudge". The judge application (`src/pages/hack/[event_id]/judge-application.js:655-660`) also compares the passcode in the browser. A client-side compare puts the passcode in the shipped JavaScript bundle, where anyone can read it. The IDE gate must verify server-side. See "Passcode gate design" below.
- The AI gateway is LiteLLM at `https://ai.ohack.dev` (`api/teams/gateway_keys.py:46`, `LITELLM_BASE_URL` env, default `https://ai.ohack.dev`). Per-team virtual keys are minted on team approval (`provision_team_gateway_key`), Fernet-encrypted in Firestore, and carry $15 / $20 lifetime budgets. Key 1 allows `muse-spark`, `kimi-k2.7-code`, `gpt-oss-120b`; Key 2 allows `muse-wonder`, `kimi-k3`. The recorded key expiry (`GATEWAY_KEY_EXPIRES = "2026-11-16T01:00:00Z"`) is already past, so no existing team key is usable for this. A dedicated service key is required; do not reuse team keys.
- The backend's other LLM path, `services/llm_service.py`, uses a default `openai.OpenAI()` client (gpt-4o for summaries, `text-embedding-3-small` for embeddings). It does not go through the LiteLLM gateway. It is a fallback option only; see "Risks".
- The lesson program is checked in at `~/workspace/proactivity/day-of-compute-dec11/mini-name-in-a-book-updated.py` (166 lines plus trailing newline; the lesson calls it 167 lines). It is also in the Coding in Color side chat and behind the verified Kodewick share link. The IDE must run this exact program as its starting code, not a rewrite.
- The lesson plan itself is `~/workspace/proactivity/day-of-compute-dec11/day-of-compute-tab3-updated-plan.docx` ("Tab 3 - Updated Plan: No Login Needed", Dec 8, 2026). Session flow: 0-5 min hook (live demo on nameinabook.com), 10-35 min hands-on in levels, 33-40 min share-outs, 40-45 min ethics bridge ("Think About It" prompts at the end of the code). The presenter notes record that the Pollinations text API needs no key (`https://text.pollinations.ai/{prompt}`) but anonymous users are limited to about one request per 15 seconds, so it is a demo tool only, never the student path.
- The site's donate link is `https://givebutter.com/a5MSes` (`src/pages/sponsor/index.js:302`). Reuse it; do not invent a donate URL.

## Goal
Build a passcode-gated Python IDE on ohack.dev where a student with no account types a shared event passcode, gets a working Python editor in the browser, runs the existing Funny Story Generator program, and makes a real API call from their Python code that sends their story prompt to an AI model server-side and renders the returned story on the page. No login, no account, no API key or secret anywhere the browser can see, and the classroom session still works if the school network blocks third-party CDNs. Target: build it tonight, Wednesday Dec 9, ruthlessly scoped for a single evening, and decide go/no-go before Friday morning. If it is not ready or fails testing, Friday runs on Kodewick + Duck.ai.

## Student and teacher user flow, end to end
1. Greg gives the class the page URL and the event passcode (his example: "CIC 2026"). He writes the passcode on the board; students type it, they do not log in.
2. The student opens the page on a classroom computer and sees a passcode screen. They enter the passcode. A wrong passcode shows "That passcode did not work. Check the board and try again." No hint about what the right one is.
3. Once unlocked, the student sees the IDE: the full Funny Story Generator program already loaded in the editor, a Run button, and an output panel. No setup, no paste step, no file to open.
4. The student presses Run. The program asks its questions one at a time in the output panel (name, hometown, hobby, sidekick, theme), exactly as it does in Kodewick. The student answers each one.
5. At Level 5, instead of printing the prompt for manual pasting, the program calls the provided helper (one line in the starting code, see "The lesson's API call") and the IDE shows the AI-written story rendered on the page, under the program's own output. The student can run again with different answers and get a different story.
6. Share-outs: 2-3 students read their rendered story aloud, same as the current plan. The ethics bridge at the end of the program still runs as written.
7. After the event, Greg rotates the passcode. Old links keep working as a page, but the old passcode no longer unlocks the IDE.

## Passcode gate design
- The passcode is a shared classroom gate, not real access control. Anyone who has the code gets in. The plan must say this on the page in plain words ("This passcode is shared with the class. It keeps casual visitors out; it is not a password.") and must never describe it as secure login, authentication, or an account.
- Verification is server-side only. The frontend sends the entered passcode to a backend endpoint; the backend compares it and, on success, returns a short-lived signed token. Do NOT copy the existing `AccessCodeForm.js` / judge-application client-side compare pattern. The passcode must never appear in shipped JavaScript, in a page prop, or in a build artifact.
- Where the passcode lives: backend environment only, as a JSON map of event slug to passcode hash, e.g. `STORY_IDE_PASSCODES='{"cic-2026-dec": "<bcrypt/argon2 hash>"}'`. Store hashes, never plaintext. Compare with a constant-time compare. The repo holds no passcode, no hash of a live passcode in a committed file, and no test fixture containing a real event passcode. Tests use a clearly fake value such as `test-passcode-123`.
- How Greg sets or rotates it: he (or an admin) sets the env var in the backend deploy (Fly secrets) and restarts/redeploys the backend. Rotation is a one-line secret change, no code change and no PR. Rotating invalidates future unlocks immediately; tokens already issued live out their remaining lifetime (see below) and are not revoked.
- The unlock token: an HMAC-signed payload (event slug + expiry) or a Flask session cookie, server-issued only. Lifetime 4 hours, covering a school day, expiring the same day. The token is required on every story-generation request. It is not a login session and must not grant access to anything else in the backend.
- Abuse controls on the unlock endpoint: rate-limit by IP (reuse the existing `ratelimiter` pattern), a generic error on failure that does not say whether the event slug or the passcode was wrong, and no lockout that a classroom could trip by accident (rate limiting, not account lockout).

## Admin kill switch
A single admin toggle that disables the feature's backend altogether, as a fail safe. If anything goes wrong during the event (abuse, runaway cost, gateway misbehavior, a bad deploy), Greg or an admin flips one switch and the whole backend for this feature stops, fast.

- **What it disables: everything backend for this feature.** When engaged, the unlock endpoint refuses new unlocks, the story-generation proxy refuses all calls, and the public status endpoint reports disabled. Code execution stops too: the page checks the status endpoint on load, and when the service is off the IDE renders a disabled state instead of the editor, so the Run button is not available either. The point is a classroom-visible off switch, not a quiet backend-only change that leaves students staring at a working editor with a dead Generate button.
- **How it is enforced: server-side, on every request.** A decorator / before-request check on the whole `/api/story/*` blueprint reads the flag and returns a `503` with a plain `{error: "disabled"}` body before any other logic runs. The frontend honors the same flag through the status endpoint, but the frontend is presentation only: even if a student bypasses the page and calls the API directly, the backend still refuses. There is no client-side path around it.
- **The flag itself: two layers, one meaning.** (1) An env var, `STORY_IDE_DISABLED`, is the durable default and the deploy-time control: `1` means off, unset or `0` means on. (2) An admin-only endpoint, `POST /api/story/admin/kill-switch` with body `{disabled: true|false}`, flips an in-memory flag (backed by a Firestore doc so it survives a single-process restart) without a redeploy, for an instant flip mid-event. The endpoint requires PropelAuth login plus the `volunteer.admin` permission, the same pattern as the existing LLM endpoints (`@auth.require_user` + `@auth.require_org_member_with_permission("volunteer.admin", ...)` in `api/llm/llm_views.py`). The endpoint state and the env var combine with OR: the feature is off if either one says off. The env var is the floor an admin endpoint cannot override; restarting the backend with the env var set keeps it off.
- **Default state: on (service running).** The kill switch defaults to disengaged. A fresh deploy with no flag set serves the IDE normally. The flag only ever turns things off.
- **How only Greg / an admin flips it:** the env var is set through Fly secrets by someone with deploy access; the admin endpoint requires a logged-in admin with the `volunteer.admin` permission. Students have no accounts and no login on this page, so they cannot call the endpoint at all: no token, no permission, and the endpoint is not linked or reachable from the student page. The status endpoint is read-only and reveals nothing but on/off.
- **What a student sees when it is off:** a clear disabled message on the page, for example "The story generator is off right now. Your teacher will let you know when it is back, or you can keep going with the printed-prompt version." Never a raw error, never a stack trace, never a 503 page. If the switch flips mid-session, the next Run or Generate shows the same message and the student's program text stays in the editor.
- **Test step (required, in the testing section below):** flip it off and verify every backend call fails closed (unlock, generate, and direct API calls with a previously valid token all return the disabled response, and the page shows the disabled message); flip it on and verify the full flow works again.

## Execution model options

### (a) In-browser Pyodide / WASM execution — RECOMMENDED
The student's code runs entirely on their own machine, in the browser, via Pyodide. There is no server-side code execution, so there is no remote-code-execution surface on ohack.dev infrastructure at all. It scales to 20 simultaneous students with zero backend compute, and it works on school computers with nothing to install.
- Network: Pyodide has no sockets, so stdlib `urllib` and `requests` do not work as-is in WASM. The lesson's API call uses `pyodide.http.pyfetch` (async fetch) through a small provided helper module (see "The lesson's API call"). The program runs with `runPythonAsync` so `await` works.
- `input()`: Pyodide needs stdin wired to the IDE's console UI (via `pyodide.setStdin` or the equivalent). This is the highest-risk UI piece in the whole build and the first thing to verify; see "What must still be verified".
- Loading: Pyodide is a large WASM payload. Self-host it from the frontend's own static assets (npm `pyodide` package or `public/`), not from a third-party CDN, so the IDE still loads if the school network blocks jsdelivr/unpkg. Show a clear loading state ("Loading Python, one moment...") and a friendly error if the WASM fails to load.
- Cost: zero per-student compute on the backend. The only backend cost is the AI call itself.

### (b) Server-side sandboxed execution — NOT recommended
Real CPython with `requests` would run the students' unmodified program, including a real `requests.post`. But it needs per-run container isolation (a sandbox per execution), hard timeouts, CPU/memory/process caps, output-size caps, no filesystem or metadata access, and rate limiting per token. That is a privileged-container service to build, host, and keep safe, with a real escape risk if the sandbox is misconfigured. It is the most faithful to the original program and the most expensive and riskiest to run. Do not build this for a classroom tool when option (a) removes the whole risk class.

### (c) Third-party execution API — NOT recommended
Verified Dec 9, 2026 by web search: Piston disables network inside sandboxes by default (`PISTON_DISABLE_NETWORKING=true`), and its public API at emkc.org is whitelist-only since Feb 15, 2026. Judge0 also disables network by default and its hosted plans are paid. A self-hosted Piston with networking flipped on is possible in theory, but it is the same privileged-container problem as option (b) plus a new external dependency, and it would put student code execution on infrastructure Opportunity Hack does not control. Do not build on it.

### Recommendation
Build option (a), Pyodide in the browser, with the API call going through the ohack.dev backend proxy (below). Reasons: no server code execution and therefore no RCE surface; no per-student backend cost; no new hosted service; works offline from ohack.dev's own assets once loaded; and the only code change to the lesson is the Level 5 API-call line plus the provided helper.

### What must still be verified for the recommended option (do this before writing the IDE)
1. `input()` in Pyodide, wired to a console UI, prompts one question at a time and returns the typed answer, for all five prompts in the starting program.
2. `pyfetch` from Pyodide to the ohack.dev backend proxy endpoint works from a plain browser with no login, and the proxy's CORS headers allow the ohack.dev origin.
3. The self-hosted Pyodide bundle loads from the frontend's own assets with third-party CDNs blocked (simulate by blocking jsdelivr/unpkg).
4. The full 167-line program runs unchanged except for the Level 5 line, and running it twice gives different stories.

## The lesson's API call
- The student's Python calls a real API. In the IDE, the starting code ships with a small preloaded helper module (for example `story_ai.py`, loaded into the Pyodide filesystem before Run) exposing one function, e.g. `story = await generate_story(ai_prompt)`. Level 5 of the starting program becomes that one call plus printing the result. Levels 1-4 stay exactly as written.
- The helper calls the backend proxy with `pyfetch`, never a model provider directly. The request body is the student's prompt (built from their answers) plus the unlock token. The response is the story text, which the IDE renders under the program output.
- The backend proxy is a new endpoint, e.g. `POST /api/story/generate`. It is unauthenticated in the PropelAuth sense (no login) but requires a valid unlock token, following the no-login precedent of `POST /api/messages/npo/submit-application` (reCAPTCHA-protected). It validates the token, validates the prompt (max ~2,000 characters, plain text only), rate-limits per IP and per token (reuse the existing `ratelimiter` pattern), then calls the LiteLLM gateway server-side with a dedicated service key and returns only the story text. The gateway key, and any other secret, never leaves the server. The proxy never returns the key, the gateway URL internals, or a stack trace.
- The gateway call uses a dedicated service key minted for this feature, not a per-team hackathon key (those expired Nov 16, 2026 and carry $15 / $20 lifetime budgets). Model: the cheapest capable gateway model available on that key (start with `muse-spark`; fall back to `gpt-oss-120b` if the first is unavailable). Cap the completion length so one story cannot burn the budget (e.g. max ~600 tokens). Log only counts and errors, never student names or prompts.
- If the gateway is down or returns an error, the student sees a friendly message ("The story machine is busy. Your answers are still here, try again in a moment.") and their program output and answers are preserved. Never a stack trace, never a key, never a raw provider error.

## Scope

### MVP (tonight: the smallest thing that gives students a real API call and a rendered story)
Tonight's MVP is smaller than a normal MVP. It is the passcode gate, the IDE, the proxy, and the kill switch, and almost nothing else. Every item below is required for the go/no-go on Friday; anything not listed here is cut for tonight.
1. Public page, e.g. `/learn/funny-story-generator`, with the passcode screen, the IDE, and the rendered story area. Minimal SEO (title + meta description); JSON-LD and Open Graph polish are cut for tonight (see cut lines). A visible Opportunity Hack donate ask linking `https://givebutter.com/a5MSes` (one link; it stays).
2. Server-side passcode check endpoint + short-lived unlock token (4-hour lifetime), env-configured passcode hashes, per-IP rate limiting.
3. Admin kill switch: env var `STORY_IDE_DISABLED` + admin-only flip endpoint + public status endpoint, enforced on the whole `/api/story/*` blueprint, with the disabled state rendered on the page. See "Admin kill switch".
4. Pyodide IDE (editor + Run + output console), self-hosted Pyodide assets, starting code = the existing 167-line program, `input()` wired to the console, one `generate_story` helper, Level 5 as the real API call.
5. Backend proxy endpoint `POST /api/story/generate`: token check, prompt validation, rate limits, server-side LiteLLM gateway call with a dedicated service key, friendly errors only, no student data stored.
6. Tests for the passcode check (right code, wrong code, expired token), the proxy (valid request, bad token, oversized prompt, gateway failure → friendly message), and the kill switch (off → everything fails closed; on → full flow works). Page tests cover the happy path with a mocked proxy. Broader test coverage is cut for tonight.

### Cut lines for tonight (in priority order: drop from the top first if time runs short)
Cut in this order. Do not cut an item lower on the list while a higher one is still in the build.
1. **Monaco editor → plain textarea.** The editor becomes a monospace `<textarea>` with the starting code. Syntax highlighting and autocomplete are polish; students can type and run code in a textarea. Drop this first.
2. **JSON-LD, Open Graph tags, and SEO polish.** Keep only the page title and meta description. Search optimization beyond that waits for the follow-up PR.
3. **Story rendering polish.** The story renders as plain formatted text under the program output. No styled story card, no print view, no share link.
4. **GA4 event for a completed story.** No analytics in tonight's build.
5. **Per-token generation caps.** Keep per-IP rate limiting only (the existing `ratelimiter` pattern). Per-token caps come in the follow-up.
6. **Self-hosted Pyodide → CDN load, only if self-hosting fights back.** Self-hosting is the plan, but if bundling the WASM eats the evening, load Pyodide from the CDN and show a clear error if it fails to load. This raises the school-network risk, so it must be called out in the go/no-go check, and Cinthia's classroom-computer test becomes mandatory rather than nice-to-have.
7. **Broader tests beyond the required set.** Keep the tests listed in MVP item 6 and drop the rest. Do not drop the kill-switch test or the proxy failure test.
8. **Do NOT cut:** the passcode gate, the kill switch, the proxy, the real API call, `input()` wiring, friendly errors, or the go/no-go check itself. If any of these cannot be done tonight, the answer is no-go and Friday runs on Kodewick + Duck.ai.

### Later improvements (do NOT build now, including not tonight)
- Saving or sharing a finished story (link, print view, gallery).
- More lessons or a lesson picker on the same IDE.
- A teacher dashboard (who is in, how many stories generated).
- Syntax highlighting themes, autocomplete, or a multi-file editor (restore Monaco here).
- Server-side execution (option (b)) or any other execution engine.
- Student accounts, progress tracking, or storing names/prompts/stories anywhere.
- Analytics beyond a single GA4 event for a completed story generation, if that is added at all.

## Required changes

### Frontend (`frontend-ohack.dev`)
1. New public page `/learn/funny-story-generator` (pages router, matching existing conventions). Passcode screen first; IDE only after unlock. No `RequiredAuthProvider`, no login redirect anywhere on this page.
2. IDE component: editor (Monaco via `@monaco-editor/react`, lazy-loaded so it does not slow the rest of the site; cut to a plain monospace textarea first if time runs short, per the cut lines) preloaded with the starting program; Run button; output console with `input()` prompts; rendered-story area below the output. Disable Run while a run is in progress; a second click must not start a second run.
3. Pyodide loading from the app's own static assets, with a loading state and a friendly failure message. No third-party CDN as a hard dependency.
4. The `generate_story` helper and the one-line Level 5 change, shipped as part of the starting code. The rest of the program is byte-identical to `mini-name-in-a-book-updated.py`.
5. SEO: page title and meta description (JSON-LD and Open Graph are cut for tonight). Follow the existing `src/lib/headMeta.js` / `src/lib/jsonLd.js` patterns for whatever ships. Donate ask linking `https://givebutter.com/a5MSes`.
6. Disabled state: on load the page calls the public status endpoint; when the service is off, render the disabled message instead of the editor, and show the same message if the switch flips mid-session. Never render a raw error.
7. Tests: page test under the feature's component directory (never under `src/pages/`; a test file there becomes a route and breaks the production build). Cover passcode gating, the full happy path with a mocked proxy, the disabled state, and the error states.

### Backend (`backend-ohack.dev`)
1. `POST /api/story/unlock`: accepts `{event, passcode}`, compares against the hashed env-configured passcode for that event with a constant-time compare, rate-limits by IP, returns a short-lived signed token on success and a generic error on failure. No passcode or hash in code, logs, or tests (tests use a fake value).
2. `POST /api/story/generate`: requires a valid unlock token; validates prompt length and type; rate-limits per IP and per token; calls the LiteLLM gateway server-side with the dedicated service key; returns `{story}` only; maps all failures to a friendly message; stores nothing.
3. Kill switch: a before-request check on the whole `/api/story/*` blueprint that reads the combined flag (env var `STORY_IDE_DISABLED` OR the admin-endpoint state) and returns `503 {error: "disabled"}` before any other logic. `GET /api/story/status` (no auth, returns `{disabled: true|false}` only). `POST /api/story/admin/kill-switch` (requires PropelAuth login + `volunteer.admin` permission, same pattern as `api/llm/llm_views.py`) with body `{disabled: true|false}`, persisted to a Firestore doc so it survives a process restart. The env var is the floor: if it says off, the admin endpoint cannot turn the feature on.
4. Gateway key provisioning: mint a dedicated service key for this feature through the existing `gateway_keys.py` machinery (or a documented equivalent), with its own budget cap and model allow-list. Record the key name and budget in the PR description, never the key itself.
5. Config: `STORY_IDE_PASSCODES` (event → hash map), `STORY_IDE_DISABLED`, and the gateway service key as Fly secrets / env vars. Document the exact secret names, the rotation steps, and the kill-switch flip steps in the PR description and in the repo README section the PR adds.
6. Tests: unit tests for unlock (correct, incorrect, rate-limited), token expiry, prompt validation, proxy error mapping, and the kill switch (off → unlock, generate, and direct calls with a valid token all return disabled; on → full flow works). Do not add tests that call the live gateway.

## What NOT to build
- Do not build server-side code execution. No `exec`, no `eval`, no subprocess running student code on the backend.
- Do not copy the existing client-side passcode compare (`AccessCodeForm.js`, judge-application line 660). Verification is server-side.
- Do not put any passcode, hash of a live passcode, API key, or gateway URL secret in the repo, in a test fixture, or in shipped JavaScript.
- Do not add accounts, login, or progress tracking. Do not store student names, prompts, or stories in Firestore or anywhere else.
- Do not use the public Piston API, Judge0 hosted plans, or any third-party execution service.
- Do not redesign the lesson, the session flow, or the program's Levels 1-4. The starting code is the existing program.
- Do not change the existing `llm` endpoints, the per-team gateway key flow, or the `AccessCodeForm` / judge passcode behavior.
- Do not call the AI provider from the browser. The browser talks only to the ohack.dev proxy.

## Acceptance criteria
- A student with no account, on a fresh browser, opens the page, enters the event passcode, and completes the full flow: answers the prompts, presses Run, and sees a real AI-written story rendered on the page.
- The API call is real, not canned: two runs with different answers return different stories, and the story reflects the student's own inputs (name, theme, sidekick).
- The full 167-line program runs with only the Level 5 line changed; Levels 1-4 are byte-identical to `mini-name-in-a-book-updated.py`.
- A wrong passcode shows a friendly error and never unlocks the IDE. An expired token is rejected by the proxy. No secret (passcode, hash, gateway key) appears in shipped JavaScript, in any repo file, or in any error message.
- The proxy returns a friendly message, never a stack trace or a key, when the gateway fails; the student's answers and program output are preserved.
- Rapid repeat generation is rate-limited (429 with `Retry-After`, reusing the existing pattern), and an oversized prompt is rejected with a friendly message.
- Kill switch: with the switch engaged, unlock, generate, and direct API calls with a previously valid token all fail closed with the disabled response, and the page shows the clear disabled message instead of the editor; with the switch disengaged, the full flow works again. The flip endpoint rejects unauthenticated requests and requests from non-admin users. No student-facing path can flip the switch.
- The page loads and runs with third-party CDNs blocked. The Pyodide bundle comes from ohack.dev's own assets (or, if the CDN fallback cut was taken, that is explicitly recorded in the go/no-go notes and Cinthia's classroom-computer test is mandatory).
- The page is public and search-friendly (title and meta description for tonight; JSON-LD and Open Graph in the follow-up) and carries the Opportunity Hack donate ask linking `https://givebutter.com/a5MSes`.
- Existing test suites pass and the production build passes. New tests cover the unlock endpoint, the proxy, and the page flow.
- One PR per repo (frontend, backend) against `develop`, as drafts for Greg's review, with the model name and version and the effort used stated in the PR description, and updated architecture diagrams included.

## Testing steps
1. Fresh browser, no account, no cookies: open the page, enter a wrong passcode (expect friendly error), then the right one (expect the IDE).
2. Run the starting program end to end with sample answers; confirm the story renders and reflects the inputs. Run again with different answers; confirm a different story.
3. Block third-party CDNs (jsdelivr, unpkg) and repeat step 2; the IDE must still load and run.
4. Test on a school-style machine if one is available (a Chromebook on the school network is the real test); otherwise test on a throttled connection. Send Cinthia the staging link to try on a classroom computer before any production use, exactly as was done for the Kodewick links.
5. Abuse checks: expired token, missing token, prompt over the length cap, 10 rapid generations from one IP (expect 429), gateway key removed from the server (expect the friendly message, not an error page).
6. Kill-switch test (required): engage the switch via the admin endpoint and verify unlock returns disabled, generate returns disabled, a direct API call with a previously valid token returns disabled, and the page shows the disabled message instead of the editor. Disengage and verify the full flow works again. Then verify an unauthenticated request and a non-admin request to the flip endpoint are both rejected.
7. Confirm in the browser devtools Network tab that no request from the page carries an API key, and that the gateway is only ever called from the backend.
8. Confirm the production build passes and the new page does not regress existing routes.
9. Go/no-go check (required, before Friday morning): run steps 1-8 against the staging deploy. The decision is made Thursday evening, Dec 10, by Greg. Go requires all of: the full flow works on a fresh browser with no account; the story is real and reflects the student's inputs; the kill-switch test passes; and either the CDN-blocked test passes or Cinthia has confirmed the page works on a classroom computer. Any failure is a no-go: Friday runs on Kodewick + Duck.ai, exactly as already planned, and nobody debugs the IDE during the sessions.

## Tonight build + Friday go/no-go: YES, tonight, ruthlessly scoped
This is a tonight build: Wednesday evening, Dec 9, for Friday's sessions. It is feasible as a stripped MVP in one evening ONLY if the verification gates pass fast. The order of work tonight:
1. First hour: verify the four items under "What must still be verified for the recommended option" (`input()` wiring, `pyfetch` to a stub proxy, self-hosted Pyodide load, full program run) plus the gateway health check (`curl https://ai.ohack.dev/v1/models` with a valid key and a real test completion). If any of these fails and cannot be fixed inside the hour, stop and call it: Friday runs on Kodewick + Duck.ai.
2. Then build in this order: passcode gate, kill switch, proxy, IDE shell, Level 5 helper. Cut lines apply in the order listed above; do not gold-plate anything while a core item is unfinished.
3. Draft PRs (one per repo) go up tonight for Greg's review. No merge, no deploy from Fable. Greg merges to staging and the go/no-go testing runs Thursday.
4. Go/no-go is Thursday evening, Dec 10, by Greg, against the staging deploy (testing step 9). Go requires the full flow working on a fresh browser, a real story reflecting the student's inputs, the kill-switch test passing, and either the CDN-blocked test passing or Cinthia confirming the page works on a classroom computer. Any failure is a no-go.
5. If it is a no-go, or if tonight's build is not ready, or if anything fails testing: Friday runs on Kodewick + Duck.ai, exactly as already planned and already sent to Cinthia. That plan works; it was verified Dec 8. Nobody debugs the IDE during the sessions, and the IDE ships later for the next Coding in Color session.

Feasibility call: feasible tonight as the stripped MVP, with the kill switch included, provided the first-hour verification gates pass. The kill switch itself is cheap (one decorator, one status endpoint, one admin endpoint) and is not what makes the evening risky. The risks are Pyodide `input()` wiring and gateway health. If either one fights back past the first hour, cut to the fallback and stop.

## Risks (flagged, not assumed away)
- **Gateway health is unverified.** There are known ohack-ai-gateway Postgres closed-connection errors and LiteLLM auth failures on record. Before building the proxy against it, Fable must verify with a valid key: `curl https://ai.ohack.dev/v1/models -H "Authorization: Bearer $KEY"` and a real test chat completion against the intended model. If the gateway is not healthy, do not build on it: fall back to the direct OpenAI path already in `services/llm_service.py` (needs a key decision by Greg) or to Pollinations (no key, ~1 request per 15 seconds anonymous, demo-only, not viable for 20 simultaneous students). Report which path was verified before opening the PRs.
- **Pyodide `input()` wiring is the top UI risk.** If one-question-at-a-time prompting cannot be made smooth, say so early and propose the fallback (a form panel that feeds answers in) rather than silently changing the lesson.
- **Pyodide bundle size and school networks.** Self-hosting removes the CDN risk but makes the first load heavy; verify load time on a throttled connection and keep the loading state honest.
- **Shared passcode leakage.** The passcode will be on a whiteboard and in students' hands; treat it as public after the event and rotate it. Never present it as security.
- **Gateway cost.** Twenty students generating several stories each is small, but an unguarded proxy is an open tap. The per-token generation cap, prompt cap, and completion cap are required, not optional.
- **Tonight timeline.** One evening is enough for the stripped MVP only if the first-hour gates pass. The most likely overrun is Pyodide `input()` wiring; the second is gateway health. The cut lines and the first-hour stop rule exist for this reason. A half-built IDE failing in front of 20 students is worse than the working Kodewick plan, which is why the go/no-go is a hard gate, not a judgment call during the sessions.
- **Kill-switch failure modes.** If the flag is only read once at process start, a mid-event flip does nothing; read it per request. If the frontend caches the status response, the disabled message never appears; do not cache it. If the admin endpoint is left without the `volunteer.admin` check, anyone logged in could flip it; the permission check is required, not optional. Test all three.
- **Async lesson wrinkle.** The starting program is synchronous Python; the API call needs `await` under `runPythonAsync`. The helper must hide that cleanly or the lesson has to teach `await` in the last five minutes. Decide this with Greg before finalizing Level 5.

## Delivery rules (Greg's standing rules for ohack.dev work)
- Submit as DRAFT PRs for Greg's review: one per repo (frontend, backend) against `develop`. No merge, no deploy.
- Every PR description carries the model name and version and the effort used to write the code, e.g. `Code written by Tarry (Muse) - Model: Muse Wonder, Effort: xhigh`. For Fable's PRs, state the model as Claude Fable 5.2 with the effort used.
- Every PR comes with updated architecture diagrams made with the latest Archify (`~/workspace/custom-skills/archify`, binary `~/workspace/custom-skills/archify/bin/archify.mjs`; version 3.3.5 in use as of Dec 7, 2026; check for a newer release before use; never rerun finalize in a folder after a failed attempt, start a fresh timestamped folder; browser-check needs `ARCHIFY_CHROME=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`).
- Never put a Jest test under `src/pages/` in frontend-ohack.dev; put page tests under the feature's component directory.
- The public page is built for search (title, meta, JSON-LD, the phrases students and teachers search for) and includes the Opportunity Hack donate ask.

## References
- Lesson plan: `~/workspace/proactivity/day-of-compute-dec11/day-of-compute-tab3-updated-plan.docx` ("Tab 3 - Updated Plan: No Login Needed", Dec 8, 2026).
- Starting program: `~/workspace/proactivity/day-of-compute-dec11/mini-name-in-a-book-updated.py`.
- Kodewick network block verified live Dec 9, 2026: `urllib` / `requests` not importable; Kodewick lists "The network (requests, sockets)" under "Not yet".
- Piston / Judge0 network status verified by web search Dec 9, 2026: Piston sandboxes disable networking by default (`PISTON_DISABLE_NETWORKING=true`); public Piston API whitelist-only since Feb 15, 2026; Judge0 network off by default, hosted plans paid.
- Audit date: Dec 9, 2026. Frontend `frontend-ohack.dev` @ `db3b8b765`, backend `backend-ohack.dev` @ `80cd7b4`, both on branch `fix/completion-deployed-p0` (local clones; `develop` was @ `1a4a00639` / `4a78598` on Dec 1, 2026).
- Gateway: LiteLLM at `https://ai.ohack.dev`; key machinery in `backend-ohack.dev:api/teams/gateway_keys.py`; gateway config notes in `~/workspace/ohack-ai-gateway-update/config-changes.md`.
- No-login POST precedent: `POST /api/messages/npo/submit-application` (`api/messages/messages_views.py:189-196`). Rate-limit pattern: `api/contact/contact_service.py:15-16`, `api/exception_views.py:39-52`. Admin-auth pattern for the kill-switch endpoint: `@auth.require_user` + `@auth.require_org_member_with_permission("volunteer.admin", ...)` (`api/llm/llm_views.py`). Client-side passcode pattern NOT to copy: `src/components/ApplicationForm/AccessCodeForm.js`, `src/pages/hack/[event_id]/judge-application.js:655-660`.
- Donate link: `https://givebutter.com/a5MSes` (`src/pages/sponsor/index.js:302`).
- Event: Day of Compute, Fri Dec 11, 2026, Phoenix College, Room 021; sessions 10:55-11:35 AM and 11:40 AM-12:20 PM; contact Cinthia Curtin, Program Manager, Coding in Color, `cinthia@codingincolor.net`.
