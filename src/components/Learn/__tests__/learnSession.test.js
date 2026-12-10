import {
  clearSession,
  isSessionLive,
  loadSession,
  loadWork,
  saveSession,
  saveWork,
} from "../learnSession";
import { appendOutput } from "../PythonIde/usePythonRunner";

const api = (expiresInMs) => ({
  token: "tok",
  expires_at: new Date(Date.now() + expiresInMs).toISOString(),
  event: "test-class",
  lesson: "story",
  first_name: "Ada",
});

beforeEach(() => window.sessionStorage.clear());

describe("learnSession", () => {
  test("saves the join result and reads it back", () => {
    saveSession(api(60 * 60 * 1000));
    expect(loadSession()).toMatchObject({ token: "tok", lesson: "story", firstName: "Ada" });
  });

  test("an expired (or nearly expired) session reads as none", () => {
    saveSession(api(30 * 1000));
    expect(loadSession()).toBeNull();
    expect(isSessionLive({ token: "t", lesson: "story", expiresAt: "not a date" })).toBe(false);
    expect(isSessionLive(null)).toBe(false);
  });

  test("lives in sessionStorage only - a shared laptop forgets the student when the tab closes", () => {
    saveSession(api(60 * 60 * 1000));
    saveWork("story", { code: "print(1)", earned: [1], runs: 2 });
    expect(window.localStorage.length).toBe(0);
    expect(loadWork("story").code).toBe("print(1)");
    clearSession();
    expect(loadSession()).toBeNull();
  });

  test("corrupt storage reads as nothing instead of throwing", () => {
    window.sessionStorage.setItem("ohack.learn.session", "{nope");
    expect(loadSession()).toBeNull();
  });
});

describe("appendOutput", () => {
  test("merges neighbours of the same kind and keeps kinds apart", () => {
    const out = appendOutput([], [["out", "a"], ["out", "b"], ["err", "x"], ["out", "c"]]);
    expect(out).toEqual([
      { kind: "out", text: "ab" },
      { kind: "err", text: "x" },
      { kind: "out", text: "c" },
    ]);
  });

  test("a program printing forever cannot grow the page without limit", () => {
    let out = [];
    for (let i = 0; i < 80; i += 1) out = appendOutput(out, [[i % 2 ? "out" : "err", "x".repeat(2000)]]);
    expect(out.reduce((n, e) => n + e.text.length, 0)).toBeLessThanOrEqual(60000);
  });
});
