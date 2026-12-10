import React, { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { FONT_MONO } from "../../../styles/fonts";

const LINE_HEIGHT = 22;
const PAD = 12;
const INDENT = "    ";

const shared = {
  fontFamily: FONT_MONO,
  fontSize: 14.5,
  lineHeight: `${LINE_HEIGHT}px`,
  padding: `${PAD}px 0`,
  margin: 0,
};

/**
 * A plain code box with line numbers. Deliberately a <textarea>: nothing to
 * download, works on a school Chromebook, and screen readers understand it.
 * Tab types four spaces (Shift+Tab leaves the box); Ctrl/⌘ + Enter runs.
 *
 * ref.scrollToText(text) scrolls to the first line containing `text`.
 */
const CodeEditor = forwardRef(function CodeEditor(
  { value, onChange, onRun, errorLine, label = "Your Python code", height = "min(68vh, 640px)" },
  ref
) {
  const areaRef = useRef(null);
  const gutterRef = useRef(null);
  const lineCount = useMemo(() => value.split("\n").length, [value]);

  useImperativeHandle(
    ref,
    () => ({
      scrollToText(text) {
        const at = value.indexOf(text);
        if (at < 0 || !areaRef.current) return;
        const line = value.slice(0, at).split("\n").length - 1;
        areaRef.current.scrollTop = Math.max(0, (line - 1) * LINE_HEIGHT);
      },
      focus() {
        if (areaRef.current) areaRef.current.focus();
      },
    }),
    [value]
  );

  const syncScroll = () => {
    if (gutterRef.current && areaRef.current) gutterRef.current.scrollTop = areaRef.current.scrollTop;
  };

  const onKeyDown = (event) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      if (onRun) onRun();
      return;
    }
    if (event.key === "Tab" && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      const area = event.target;
      const { selectionStart: start, selectionEnd: end } = area;
      onChange(value.slice(0, start) + INDENT + value.slice(end));
      requestAnimationFrame(() => {
        area.selectionStart = area.selectionEnd = start + INDENT.length;
      });
    }
  };

  return (
    <div
      style={{
        display: "flex",
        height,
        border: "1px solid var(--line)",
        borderRadius: 10,
        overflow: "hidden",
        background: "var(--surface)",
      }}
    >
      <div
        ref={gutterRef}
        aria-hidden="true"
        style={{
          ...shared,
          flex: "0 0 auto",
          minWidth: 46,
          overflow: "hidden",
          textAlign: "right",
          color: "var(--faint)",
          background: "var(--surface-2)",
          borderRight: "1px solid var(--line)",
          userSelect: "none",
        }}
      >
        {Array.from({ length: lineCount }, (_, i) => (
          <div
            key={i}
            style={{
              padding: "0 8px",
              ...(errorLine === i + 1
                ? { background: "var(--accent)", color: "#fff", fontWeight: 700 }
                : null),
            }}
          >
            {i + 1}
          </div>
        ))}
        <div style={{ height: 40 }} />
      </div>
      <textarea
        ref={areaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={syncScroll}
        onKeyDown={onKeyDown}
        aria-label={label}
        aria-describedby="learn-editor-hint"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        wrap="off"
        style={{
          ...shared,
          flex: 1,
          minWidth: 0,
          padding: `${PAD}px 12px`,
          border: 0,
          outline: "none",
          resize: "none",
          color: "var(--ink)",
          background: "transparent",
          whiteSpace: "pre",
          overflow: "auto",
          tabSize: 4,
        }}
      />
      <span id="learn-editor-hint" style={{ position: "absolute", left: -9999 }}>
        Tab types four spaces. Press Shift and Tab to leave the code box. Control or Command plus
        Enter runs your code.
      </span>
    </div>
  );
});

export default CodeEditor;
