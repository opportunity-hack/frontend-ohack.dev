import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import CodeEditor from "../PythonIde/CodeEditor";
import toggleComment from "../PythonIde/toggleComment";
import { LEVELS_1_TO_4 as STARTER } from "../lessons/story/starter";

const LEVEL_3 = [
  '# if theme == "space":',
  '#     print(f"{name} opened the door and floated into the stars,")',
  '#     print(f"where a friendly comet needed help finding home.")',
  '# elif theme == "ocean":',
  '#     print(f"{name} opened the door and dove into a coral city,")',
  '#     print(f"where the sea turtles had lost their map.")',
  "# else:",
  '#     print(f"{name} opened the door... and it led right back")',
].join("\n");

const LEVEL_3_ON = [
  'if theme == "space":',
  '    print(f"{name} opened the door and floated into the stars,")',
  '    print(f"where a friendly comet needed help finding home.")',
  'elif theme == "ocean":',
  '    print(f"{name} opened the door and dove into a coral city,")',
  '    print(f"where the sea turtles had lost their map.")',
  "else:",
  '    print(f"{name} opened the door... and it led right back")',
].join("\n");

describe("toggleComment", () => {
  it("removes the # and one space from every selected line, keeping the indent", () => {
    const result = toggleComment(LEVEL_3, 0, LEVEL_3.length);
    expect(result.value).toBe(LEVEL_3_ON);
    expect(result.mode).toBe("uncomment");
    expect([result.selectionStart, result.selectionEnd]).toEqual([0, LEVEL_3_ON.length]);
  });

  it("puts the # back the same way, so twice is a round trip", () => {
    const off = toggleComment(LEVEL_3_ON, 0, LEVEL_3_ON.length);
    expect(off.mode).toBe("comment");
    expect(off.value).toBe(LEVEL_3);
  });

  it("works when the selection starts and ends in the middle of lines", () => {
    const text = `x = 1\n${LEVEL_3}\ny = 2`;
    const start = text.indexOf("theme");
    const end = text.lastIndexOf("print(") + 3;
    expect(toggleComment(text, start, end).value).toBe(`x = 1\n${LEVEL_3_ON}\ny = 2`);
  });

  it("leaves out the next line when the selection ends at its very start", () => {
    const text = "# a = 1\n# b = 2\n# c = 3";
    expect(toggleComment(text, 0, "# a = 1\n# b = 2\n".length).value).toBe("a = 1\nb = 2\n# c = 3");
  });

  it("skips blank lines and comments a mixed block instead of half-changing it", () => {
    expect(toggleComment("# a = 1\n\n# b = 2", 0, 16).value).toBe("a = 1\n\nb = 2");
    expect(toggleComment("a = 1\n# b = 2", 0, 13).value).toBe("# a = 1\n# # b = 2");
  });

  it("adds the # at the block's own indent", () => {
    expect(toggleComment("def f():\n    a = 1\n    b = 2", 9, 28).value).toBe(
      "def f():\n    # a = 1\n    # b = 2"
    );
  });

  it("with no selection, changes just the line the cursor is on", () => {
    const text = "# a = 1\n# b = 2";
    const result = toggleComment(text, 12, 12);
    expect(result.value).toBe("# a = 1\nb = 2");
    expect(result.selectionStart).toBe(result.selectionEnd);
  });

  it("does nothing on blank lines", () => {
    expect(toggleComment("a\n\nb", 2, 2).changed).toBe(false);
  });

  it("turns on every level of the real lesson into text Python can still indent", () => {
    const start = STARTER.indexOf('# theme = input(');
    const end = STARTER.indexOf('to the library. Some doors need the magic word!")') + 10;
    const block = toggleComment(STARTER, start, end).replacement;
    expect(block).toContain('\nif theme == "space":\n    print(');
    expect(block).not.toMatch(/^\s*#/m);
    block
      .split("\n")
      .filter((line) => line.trim())
      .forEach((line) => expect(/^ */.exec(line)[0].length % 4).toBe(0));
  });
});

describe("CodeEditor comment shortcut", () => {
  function setup(value) {
    const onChange = jest.fn();
    render(<CodeEditor value={value} onChange={onChange} />);
    const area = screen.getByLabelText("Your Python code");
    area.setSelectionRange(0, value.length);
    return { area, onChange };
  }

  it("Ctrl + / uncomments the selected lines (Windows, Chromebook)", () => {
    const { area, onChange } = setup(LEVEL_3);
    fireEvent.keyDown(area, { key: "/", code: "Slash", ctrlKey: true });
    expect(onChange).toHaveBeenCalledWith(LEVEL_3_ON);
  });

  it("⌘ + / does the same (Mac)", () => {
    const { area, onChange } = setup(LEVEL_3);
    fireEvent.keyDown(area, { key: "/", code: "Slash", metaKey: true });
    expect(onChange).toHaveBeenCalledWith(LEVEL_3_ON);
  });

  it("a plain / is just typing", () => {
    const { area, onChange } = setup(LEVEL_3);
    fireEvent.keyDown(area, { key: "/", code: "Slash" });
    expect(onChange).not.toHaveBeenCalled();
  });
});
