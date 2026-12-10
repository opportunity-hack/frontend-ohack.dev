import React from "react";
import { nextLevel } from "./lessons/story/levels";

/**
 * Five badges across the top: earned (filled), next (glowing), locked (quiet).
 * Clicking a badge scrolls the code to that level. Under them, one line daring
 * the student to try the next level.
 */
export default function LevelRail({ levels, earned, onPick }) {
  const done = new Set(earned);
  const upNext = nextLevel(levels, earned);
  return (
    <nav aria-label="Levels" style={{ marginTop: 14 }}>
      <ol style={{ display: "flex", flexWrap: "wrap", gap: 8, listStyle: "none", margin: 0, padding: 0 }}>
        {levels.map((level) => {
          const isDone = done.has(level.n);
          const isNext = upNext && upNext.n === level.n;
          return (
            <li key={level.n}>
              <button
                type="button"
                onClick={() => onPick(level)}
                className={isNext ? "learn-badge learn-badge--next" : "learn-badge"}
                aria-current={isNext ? "step" : undefined}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 14px",
                  fontFamily: "inherit",
                  fontSize: 14.5,
                  fontWeight: 600,
                  cursor: "pointer",
                  borderRadius: 999,
                  border: `1.5px solid ${isDone ? "var(--success)" : isNext ? "var(--accent)" : "var(--line)"}`,
                  background: isDone ? "var(--success)" : "var(--surface)",
                  color: isDone ? "#fff" : isNext ? "var(--accent)" : "var(--muted)",
                }}
              >
                <span aria-hidden="true">{isDone ? "★" : isNext ? level.emoji : "○"}</span>
                <span>
                  Level {level.n}
                  <span style={{ fontWeight: 400 }}> · {level.title}</span>
                </span>
                <span style={{ position: "absolute", left: -9999 }}>
                  {isDone ? "(done)" : isNext ? "(up next)" : "(not yet)"}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <p style={{ margin: "10px 0 0", fontSize: 15.5, color: "var(--ink)" }} aria-live="polite">
        {upNext ? (
          <>
            <strong style={{ color: "var(--accent)" }}>Level {upNext.n}:</strong> {upNext.dare}
          </>
        ) : (
          <>
            <strong style={{ color: "var(--success)" }}>All five levels done!</strong> Change the
            details, run it again and see what the AI writes next.
          </>
        )}
      </p>
    </nav>
  );
}
