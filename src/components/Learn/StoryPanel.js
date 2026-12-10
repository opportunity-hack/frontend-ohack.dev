import React from "react";

/**
 * Where the AI's story lands (Level 5). The student's own `ask_ai` hides
 * errors on purpose, so when a call fails this panel says why in plain words.
 */
export default function StoryPanel({ heading, story }) {
  if (!story) return null;
  const isStory = Boolean(story.text);
  return (
    <section
      aria-live="polite"
      className="ohx-card"
      style={{
        marginTop: 14,
        padding: "18px 20px",
        borderColor: isStory ? "var(--accent)" : "var(--line)",
        background: isStory ? "var(--accent-soft)" : "var(--surface-2)",
      }}
    >
      <h3 className="ohx-display" style={{ fontSize: 20, margin: 0 }}>
        {isStory ? `📖 ${heading}` : "The AI didn't answer this time"}
      </h3>
      <p style={{ margin: "10px 0 0", fontSize: 16.5, lineHeight: 1.65, whiteSpace: "pre-wrap" }}>
        {isStory ? story.text : story.note}
      </p>
      {isStory && (
        <p style={{ margin: "12px 0 0", fontSize: 13.5, color: "var(--muted)" }}>
          An AI model wrote this from the prompt your code sent. Run it again for a different story.
        </p>
      )}
    </section>
  );
}
