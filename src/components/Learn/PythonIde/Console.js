import React, { useEffect, useRef, useState } from "react";
import { FONT_MONO } from "../../../styles/fonts";

const COLORS = { out: "#E8ECF4", err: "#FFB4A2", in: "#9BE9A8", note: "#9AA4B8" };

function AnswerBox({ prompt, onSubmit }) {
  const [value, setValue] = useState("");
  const inputRef = useRef(null);
  useEffect(() => {
    if (inputRef.current) inputRef.current.focus();
  }, []);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(value);
      }}
      style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 2 }}
    >
      <label htmlFor="learn-console-answer" style={{ color: COLORS.out, whiteSpace: "pre-wrap" }}>
        {prompt || "Type your answer:"}
      </label>
      <input
        id="learn-console-answer"
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={500}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        style={{
          flex: "1 1 160px",
          minWidth: 120,
          padding: "6px 10px",
          font: "inherit",
          color: "#16181D",
          background: "#FFFDF5",
          border: "2px solid #FFD166",
          borderRadius: 6,
        }}
      />
      <button
        type="submit"
        style={{
          padding: "6px 14px",
          font: "inherit",
          fontWeight: 700,
          color: "#16181D",
          background: "#FFD166",
          border: 0,
          borderRadius: 6,
          cursor: "pointer",
        }}
      >
        Enter ↵
      </button>
    </form>
  );
}

/**
 * The program's output. When the program calls input(), the question appears
 * with a box to type the answer — one question at a time, like a real terminal.
 */
export default function Console({ output, inputPrompt, onSubmitInput, status, placeholder }) {
  const boxRef = useRef(null);
  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
  }, [output, inputPrompt]);

  const empty = output.length === 0 && inputPrompt === null;
  return (
    <div
      ref={boxRef}
      role="log"
      aria-label="Program output"
      aria-live="polite"
      style={{
        fontFamily: FONT_MONO,
        fontSize: 14.5,
        lineHeight: "22px",
        minHeight: 220,
        maxHeight: "min(52vh, 480px)",
        overflow: "auto",
        padding: "14px 16px",
        borderRadius: 10,
        background: "#141A2A",
        color: COLORS.out,
      }}
    >
      {empty && <span style={{ color: COLORS.note }}>{placeholder}</span>}
      <pre style={{ margin: 0, font: "inherit", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
        {output.map((entry, i) => (
          <span key={i} style={{ color: COLORS[entry.kind] || COLORS.out }}>
            {entry.text}
          </span>
        ))}
      </pre>
      {inputPrompt !== null && (
        <AnswerBox key={output.length} prompt={inputPrompt} onSubmit={onSubmitInput} />
      )}
      {status === "running" && inputPrompt === null && (
        <span style={{ color: COLORS.note }} aria-hidden="true">
          ▍
        </span>
      )}
    </div>
  );
}
