import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import { getLearnStatus, LEARN_GENERATE_URL } from "../../lib/learnApi";
import JoinClass from "./JoinClass";
import LevelRail from "./LevelRail";
import LevelUpCelebration from "./LevelUpCelebration";
import StoryPanel from "./StoryPanel";
import CodeEditor from "./PythonIde/CodeEditor";
import Console from "./PythonIde/Console";
import { usePythonRunner } from "./PythonIde/usePythonRunner";
import { useLearnProgress } from "./useLearnProgress";
import { earnedLevels, nextLevel } from "./lessons/story/levels";
import {
  clearSession,
  clearWork,
  isSessionLive,
  loadSession,
  loadWork,
  saveWork,
} from "./learnSession";

const CSS = `
.learn-badge{position:relative;transition:transform .15s ease}
.learn-badge:hover{transform:translateY(-1px)}
.learn-badge:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
.learn-badge--next{animation:learn-glow 1.6s ease-in-out infinite}
@keyframes learn-glow{50%{box-shadow:0 0 0 6px rgba(226,85,46,.18)}}
.learn-grid{display:grid;gap:18px;grid-template-columns:minmax(0,1fr);margin-top:16px}
@media (min-width:1000px){.learn-grid{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)}}
.learn-tool{display:inline-flex;align-items:center;gap:8px;padding:10px 16px;font:inherit;font-size:15.5px;font-weight:600;cursor:pointer;
  border-radius:8px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}
.learn-tool:disabled{opacity:.5;cursor:default}
.learn-tool:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
.learn-run{background:var(--success);border-color:var(--success);color:#fff;font-size:17px;padding:10px 24px}
.learn-help[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:#fff}
@media (prefers-reduced-motion: reduce){.learn-badge--next{animation:none}.learn-badge{transition:none}}
`;

const AI_NOTES = {
  network: "Your code couldn't reach the AI server. Check the internet connection and run it again.",
  timeout: "The AI took too long to answer. Run it again in a moment.",
  busy: "The AI is very busy with your classmates right now. Run it again in a moment.",
};

function aiNote(message) {
  return (
    AI_NOTES[message.code] ||
    message.message ||
    "The AI couldn't write a story just now. Run it again in a moment."
  );
}

const cardStyle = { padding: "24px 26px", maxWidth: 560 };

function Notice({ title, children, action }) {
  return (
    <div className="ohx-card" style={cardStyle} role="status">
      <h2 className="ohx-display" style={{ fontSize: 24, margin: 0 }}>
        {title}
      </h2>
      <p style={{ margin: "10px 0 0", color: "var(--muted)" }}>{children}</p>
      {action}
    </div>
  );
}

/** The IDE. Mounted only after a student has joined, so Python loads only then. */
function Workspace({ lesson, session, onSessionLost, onDisabled, onLeave }) {
  const starter = useMemo(() => lesson.buildStarter({ apiUrl: LEARN_GENERATE_URL }), [lesson]);
  const [code, setCode] = useState(starter);
  const [earned, setEarned] = useState([]);
  const [runs, setRuns] = useState(0);
  const [help, setHelp] = useState(false);
  const [lastError, setLastError] = useState(null);
  const [errorStreak, setErrorStreak] = useState(0);
  const [story, setStory] = useState(null);
  const [celebrating, setCelebrating] = useState([]);
  const [confirmReset, setConfirmReset] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [levelAt, setLevelAt] = useState(() => Date.now());
  const editorRef = useRef(null);
  const storyRef = useRef(null);
  const runFlags = useRef({ story: null, lost: null, disabled: false });

  useEffect(() => {
    const saved = loadWork(lesson.slug);
    if (saved && typeof saved.code === "string") {
      setCode(saved.code);
      setEarned(Array.isArray(saved.earned) ? saved.earned : []);
      setRuns(Number(saved.runs) || 0);
      if (saved.levelAt) setLevelAt(saved.levelAt);
    }
    setHydrated(true);
  }, [lesson.slug]);

  // Keep the student's work through a refresh: saved shortly after each change,
  // and right away when the tab is hidden, closed or this view goes away.
  const workRef = useRef(null);
  workRef.current = hydrated ? { code, earned, runs, levelAt } : null;
  useEffect(() => {
    if (!hydrated) return undefined;
    const timer = setTimeout(() => saveWork(lesson.slug, workRef.current), 400);
    return () => clearTimeout(timer);
  }, [hydrated, lesson.slug, code, earned, runs, levelAt]);
  useEffect(() => {
    const flush = () => {
      if (workRef.current) saveWork(lesson.slug, workRef.current);
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      flush();
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [lesson.slug]);

  const handleApi = (message) => {
    if (message.ok && message.story) {
      runFlags.current.story = message.story;
      setStory({ text: message.story });
    } else if (message.code === "invalid_token" || message.code === "token_expired") {
      runFlags.current.lost = message.code;
    } else if (message.code === "disabled") {
      runFlags.current.disabled = true;
    } else {
      setStory({ note: aiNote(message) });
    }
  };

  const handleDone = (report, { stopped }) => {
    if (stopped) return;
    const flags = runFlags.current;
    if (report && report.ok) {
      setLastError(null);
      setErrorStreak(0);
    } else if (report && report.error) {
      const same =
        lastError && lastError.type === report.error.type && lastError.line === report.error.line;
      setErrorStreak(same ? errorStreak + 1 : 1);
      setLastError({ type: report.error.type, line: report.error.line || null });
    }
    const fresh = earnedLevels(lesson.levels, report, Boolean(flags.story)).filter(
      (n) => !earned.includes(n)
    );
    if (fresh.length) {
      setEarned([...earned, ...fresh].sort((a, b) => a - b));
      setLevelAt(Date.now());
      setCelebrating((queue) => [...queue, ...fresh]);
    }
    if (flags.lost) onSessionLost(flags.lost);
    else if (flags.disabled) onDisabled();
  };

  const runner = usePythonRunner({ enabled: true, onDone: handleDone, onApi: handleApi });

  const state =
    runner.status === "running"
      ? "running"
      : runner.status === "answering"
        ? "answering"
        : lastError
          ? "error"
          : "editing";
  const level = earned.length ? Math.max(...earned) : 0;
  useLearnProgress({
    token: session.token,
    snapshot: { level, state, last_error: lastError, error_streak: errorStreak, runs, help },
    levelAt,
    onRejected: (rejected) => (rejected === "disabled" ? onDisabled() : onSessionLost(rejected)),
  });

  const run = () => {
    if (runner.status !== "ready") return;
    if (!isSessionLive(session)) {
      onSessionLost("token_expired");
      return;
    }
    runFlags.current = { story: null, lost: null, disabled: false };
    setStory(null);
    setRuns((n) => n + 1);
    runner.run(code, session.token);
  };

  const closeCelebration = useCallback(() => setCelebrating((queue) => queue.slice(1)), []);
  const showing = celebrating.length ? lesson.levels.find((l) => l.n === celebrating[0]) : null;
  const upNext = nextLevel(lesson.levels, earned);
  const afterCelebration = () => {
    const more = celebrating.length > 1;
    closeCelebration();
    if (more) return;
    if (upNext && editorRef.current) editorRef.current.scrollToText(upNext.marker);
    else if (storyRef.current) storyRef.current.scrollIntoView({ block: "center" });
  };

  const busy = runner.status === "running" || runner.status === "answering";
  const placeholder =
    runner.status === "loading" || runner.status === "idle"
      ? "Python is loading… (a few seconds the first time)"
      : "Press Run to start your program. Its output shows up here.";

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 16px" }}>
        <p style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
          Hi, {session.firstName}! <span aria-hidden="true">👋</span>
        </p>
        <button
          type="button"
          onClick={onLeave}
          className="ohx-link"
          style={{ background: "none", border: 0, padding: 0, fontSize: 14, cursor: "pointer" }}
        >
          Not {session.firstName}? Start over
        </button>
      </div>

      <LevelRail
        levels={lesson.levels}
        earned={earned}
        onPick={(picked) => editorRef.current && editorRef.current.scrollToText(picked.marker)}
      />

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 16 }}>
        <button
          type="button"
          className="learn-tool learn-run"
          onClick={run}
          disabled={runner.status !== "ready"}
        >
          <span aria-hidden="true">▶</span> {busy ? "Running…" : "Run"}
        </button>
        <button type="button" className="learn-tool" onClick={runner.stop} disabled={!busy}>
          <span aria-hidden="true">■</span> Stop
        </button>
        <button
          type="button"
          className="learn-tool learn-help"
          aria-pressed={help}
          onClick={() => setHelp((on) => !on)}
        >
          <span aria-hidden="true">✋</span> {help ? "Help is on the way - tap to cancel" : "I need help"}
        </button>
        <button
          type="button"
          className="learn-tool"
          title="Ctrl + / (⌘ + / on a Mac)"
          // Keep the cursor and the selection in the code box.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editorRef.current && editorRef.current.toggleComment()}
        >
          <span aria-hidden="true">#</span> Add / remove #
        </button>
        <span style={{ flex: 1 }} />
        {confirmReset ? (
          <span role="group" aria-label="Reset code" style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
            <span style={{ fontSize: 14.5 }}>Replace your code with the starting program?</span>
            <button
              type="button"
              className="learn-tool"
              onClick={() => {
                setCode(starter);
                setLastError(null);
                setConfirmReset(false);
              }}
            >
              Yes, start over
            </button>
            <button type="button" className="learn-tool" onClick={() => setConfirmReset(false)}>
              Keep my code
            </button>
          </span>
        ) : (
          <button type="button" className="learn-tool" onClick={() => setConfirmReset(true)} disabled={busy}>
            Reset code
          </button>
        )}
      </div>

      {runner.status === "failed" && (
        <div role="alert" className="ohx-card" style={{ marginTop: 14, padding: "14px 18px" }}>
          <p style={{ margin: 0 }}>{runner.loadError}</p>
          <button type="button" className="learn-tool" style={{ marginTop: 10 }} onClick={runner.retryLoad}>
            Try again
          </button>
        </div>
      )}

      <div className="learn-grid">
        <div>
          <CodeEditor
            ref={editorRef}
            value={code}
            onChange={(next) => {
              setCode(next);
            }}
            onRun={run}
            errorLine={lastError && state === "error" ? lastError.line : null}
          />
          <p style={{ margin: "8px 0 0", fontSize: 13.5, color: "var(--muted)" }}>
            To turn a line on, delete the <code>#</code> <em>and the space after it</em>. For many
            lines at once: select them, then press <kbd>Ctrl</kbd> + <kbd>/</kbd> (<kbd>⌘</kbd> +{" "}
            <kbd>/</kbd> on a Mac) or the <strong>Add / remove #</strong> button. Select only the
            code lines, not the notes above them. Run with the green button or Ctrl + Enter.
          </p>
        </div>
        <div>
          <Console
            output={runner.output}
            inputPrompt={runner.inputPrompt}
            onSubmitInput={runner.submitInput}
            status={runner.status}
            placeholder={placeholder}
          />
          <div ref={storyRef}>
            <StoryPanel heading={lesson.storyHeading} story={story} />
          </div>
        </div>
      </div>

      {showing && (
        <LevelUpCelebration
          key={showing.n}
          level={showing}
          totalLevels={lesson.levels.length}
          next={celebrating.length > 1 ? lesson.levels.find((l) => l.n === celebrating[1]) : upNext}
          story={story && story.text}
          onNext={afterCelebration}
          onClose={closeCelebration}
        />
      )}
    </>
  );
}

/**
 * One lesson's page body: checks the activity is on, asks the student to join
 * their class, then shows the IDE.
 *
 * A failed status check shows a Retry card — never "the class is off".
 */
export default function LearnClassroom({ lesson }) {
  const router = useRouter();
  const [phase, setPhase] = useState("checking"); // checking | off | unreachable | join | class
  const [session, setSession] = useState(null);
  const [notice, setNotice] = useState("");

  const check = useCallback(async () => {
    setPhase("checking");
    try {
      const status = await getLearnStatus();
      if (status && status.disabled) {
        setPhase("off");
        return;
      }
    } catch (err) {
      setPhase("unreachable");
      return;
    }
    const stored = loadSession();
    if (stored && stored.lesson === lesson.slug) {
      setSession(stored);
      setPhase("class");
    } else {
      setPhase("join");
    }
  }, [lesson.slug]);

  useEffect(() => {
    check();
  }, [check]);

  const handleJoined = (joined) => {
    setNotice("");
    if (joined.lesson !== lesson.slug) {
      router.push(`/learn/${joined.lesson}`);
      return;
    }
    setSession(joined);
    setPhase("class");
  };

  const handleSessionLost = useCallback(() => {
    clearSession();
    setSession(null);
    setNotice("Your class session ended. Join again to keep going - your code is still here.");
    setPhase("join");
  }, []);

  const handleLeave = () => {
    clearSession();
    clearWork(lesson.slug);
    setSession(null);
    setNotice("");
    setPhase("join");
  };

  return (
    <div style={{ marginTop: 22 }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {phase === "checking" && (
        <div className="ohx-card" style={{ ...cardStyle, minHeight: 120 }} aria-busy="true">
          <p style={{ margin: 0, color: "var(--muted)" }}>Getting your classroom ready…</p>
        </div>
      )}
      {phase === "off" && (
        <Notice title="This activity is turned off right now">
          Your teacher will let you know when it's back. If you already wrote code here, it's still
          saved in this tab.
          <br />
          <button type="button" className="learn-tool" style={{ marginTop: 14 }} onClick={check}>
            Check again
          </button>
        </Notice>
      )}
      {phase === "unreachable" && (
        <Notice title="We couldn't reach the class server">
          That's usually the internet connection. Wait a moment, then try again.
          <br />
          <button type="button" className="learn-tool" style={{ marginTop: 14 }} onClick={check}>
            Try again
          </button>
        </Notice>
      )}
      {phase === "join" && <JoinClass onJoined={handleJoined} notice={notice} />}
      {phase === "class" && session && (
        <Workspace
          lesson={lesson}
          session={session}
          onSessionLost={handleSessionLost}
          onDisabled={() => setPhase("off")}
          onLeave={handleLeave}
        />
      )}
    </div>
  );
}
