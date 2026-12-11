/**
 * Comment / uncomment the lines a selection touches (Ctrl + / or ⌘ + /).
 *
 * Works the way the lesson asks students to do it by hand: "delete the # and
 * the space after it". So `#     print(x)` becomes `    print(x)` — the rest of
 * the indentation is kept, which is what Python needs.
 *
 * - Every non-blank line already starts with `#` → remove it from each.
 * - Otherwise → add `# ` to each non-blank line, at the block's shallowest indent.
 * - Blank lines are left alone.
 * - A selection that ends at the very start of a line does not include that line.
 *
 * Returns the new text, the replaced range (`from`..`to` in the OLD text, with
 * its `replacement`) and where the selection should sit afterwards.
 */
const COMMENTED = /^(\s*)#( ?)/;
const INDENT = /^\s*/;

const isBlank = (line) => line.trim() === "";

export default function toggleComment(value, selectionStart, selectionEnd) {
  const start = Math.max(0, Math.min(selectionStart, selectionEnd));
  let end = Math.min(value.length, Math.max(selectionStart, selectionEnd));
  if (end > start && value[end - 1] === "\n") end -= 1;

  const from = value.lastIndexOf("\n", start - 1) + 1;
  const nextBreak = value.indexOf("\n", end);
  const to = nextBreak === -1 ? value.length : nextBreak;

  const lines = value.slice(from, to).split("\n");
  const real = lines.filter((line) => !isBlank(line));
  if (real.length === 0) {
    return { value, from, to, replacement: value.slice(from, to), selectionStart, selectionEnd, changed: false };
  }

  const uncomment = real.every((line) => COMMENTED.test(line));
  const depth = Math.min(...real.map((line) => INDENT.exec(line)[0].length));

  const changedLines = lines.map((line) => {
    if (isBlank(line)) return line;
    if (uncomment) return line.replace(COMMENTED, "$1");
    return `${line.slice(0, depth)}# ${line.slice(depth)}`;
  });
  const replacement = changedLines.join("\n");
  const next = value.slice(0, from) + replacement + value.slice(to);

  let nextStart = from;
  let nextEnd = from + replacement.length;
  if (selectionStart === selectionEnd) {
    // No selection: keep the cursor on the same character of its line.
    const delta = changedLines[0].length - lines[0].length;
    const caret = Math.max(from, Math.min(from + changedLines[0].length, start + delta));
    nextStart = caret;
    nextEnd = caret;
  }

  return {
    value: next,
    from,
    to,
    replacement,
    selectionStart: nextStart,
    selectionEnd: nextEnd,
    changed: next !== value,
    mode: uncomment ? "uncomment" : "comment",
  };
}
