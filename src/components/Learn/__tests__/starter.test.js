import fs from "fs";
import path from "path";
import {
  buildStarterProgram,
  LEVELS_1_TO_4,
  PROMPT_BUILDER,
} from "../lessons/story/starter";
import { STORY_LEVELS } from "../lessons/story/levels";

// The file Greg teaches from. Levels 1-4 must reach students byte for byte.
const fixture = fs
  .readFileSync(
    path.join(__dirname, "../lessons/story/__fixtures__/mini-name-in-a-book-updated.py"),
    "utf8"
  )
  .split("\n");
const lines = (from, to) => fixture.slice(from - 1, to).join("\n");

describe("Funny Story Generator starting program", () => {
  const program = buildStarterProgram({ apiUrl: "https://api.example.test/api/learn/ai/generate" });

  test("Levels 1-4 are identical to the lesson file (lines 20-97)", () => {
    expect(LEVELS_1_TO_4).toBe(lines(20, 97));
    expect(program).toContain(lines(20, 97));
  });

  test("the prompt builder is identical to the lesson file (lines 117-134)", () => {
    expect(PROMPT_BUILDER).toBe(lines(117, 134));
    expect(program).toContain(lines(117, 134));
  });

  test("imports random first, exactly as the lesson file does, then requests", () => {
    expect(fixture[17]).toBe("import random"); // line 18 of the lesson file
    expect(program).toContain("\nimport random\nimport requests\n");
  });

  test("Level 5 is a visible requests.post to the address it was given", () => {
    expect(program).toContain('API_URL = "https://api.example.test/api/learn/ai/generate"');
    expect(program).toContain('resp = requests.post(API_URL, json={"prompt": prompt}, timeout=30)');
    expect(program).toContain('return resp.json()["story"]');
    expect(program).toContain("# ai_story = ask_ai(ai_prompt)");
  });

  test("no longer sends students to another website to paste a prompt", () => {
    expect(program).not.toMatch(/duck\.ai|kodewick/i);
  });

  test("never contains a key, a token or the gateway address", () => {
    expect(program).not.toMatch(/sk-|Bearer|Authorization|ai\.ohack\.dev/);
  });

  test("every level's marker exists in the program (the level rail scrolls to it)", () => {
    STORY_LEVELS.forEach((level) => expect(program).toContain(level.marker));
  });

  test("the ethics questions are still there, with the Level 5 one about the API call", () => {
    expect(program).toContain(lines(148, 159));
    expect(program).toContain("Level 5 sent your NAME to a server on the internet");
  });
});
