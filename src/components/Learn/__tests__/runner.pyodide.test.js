/**
 * @jest-environment node
 */
// Runs the REAL public/learn/runner.py + requests.py inside REAL Pyodide (the
// same Python the browser gets), with scripted answers and a recorded HTTP
// hook. This is the proof that the lesson file works as students will use it.
import { spawn } from "child_process";
import path from "path";
import readline from "readline";
import { buildStarterProgram } from "../lessons/story/starter";

const ROOT = path.join(__dirname, "../../../..");
const API_URL = "https://api.example.test/api/learn/ai/generate";

/** What a student does level by level: delete "# " from the code lines. */
function uncommentLevels(source) {
  let on = false;
  return source
    .split("\n")
    .map((line) => {
      if (line.includes("LEVEL 2 - MAKE IT YOURS")) on = true;
      if (line.includes("THINK ABOUT IT")) on = false;
      const isCode =
        /^# (hometown =|hobby =|sidekick =|theme =|print\(|if theme|elif theme|else:|    print\(|twist =|ending =|    "|    f"|\]\)|ai_story =)/.test(
          line
        );
      return on && isCode ? line.slice(2) : line;
    })
    .join("\n");
}

let run;
let console_;
let http;
let httpReply;
let harness;

// Jest cannot load Pyodide inside its own process, so the real Python runs in
// a small Node helper (scripts/learn-python-harness.mjs) and this test talks to
// it one program at a time.
beforeAll(async () => {
  harness = spawn(process.execPath, [path.join(ROOT, "scripts/learn-python-harness.mjs")], {
    stdio: ["pipe", "pipe", "inherit"],
  });
  const waiting = new Map();
  let ready;
  const isReady = new Promise((resolve, reject) => {
    ready = resolve;
    harness.on("exit", (code) => reject(new Error(`Python helper exited early (${code})`)));
  });
  readline.createInterface({ input: harness.stdout }).on("line", (line) => {
    const message = JSON.parse(line);
    if (message.ready) ready();
    else if (waiting.has(message.id)) {
      waiting.get(message.id)(message);
      waiting.delete(message.id);
    }
  });
  await isReady;
  let nextId = 0;
  run = (code, answers = []) =>
    new Promise((resolve) => {
      nextId += 1;
      waiting.set(nextId, (message) => {
        console_ = message.console;
        http = message.http;
        resolve(message.report);
      });
      harness.stdin.write(`${JSON.stringify({ id: nextId, code, answers, httpReply })}\n`);
    });
}, 60000);

afterAll(() => {
  if (harness) {
    harness.removeAllListeners("exit");
    harness.kill();
  }
});

beforeEach(() => {
  httpReply = { status: 200, text: JSON.stringify({ story: "Ada met a talking javelina." }), headers: {} };
});

const starter = buildStarterProgram({ apiUrl: API_URL });
const full = uncommentLevels(starter);

describe("the lesson program in real Python", () => {
  test("as handed out: asks for a name, tells the Level 1 story, makes no network call", async () => {
    const report = await run(starter, ["Ada"]);
    expect(report).toMatchObject({ ok: true, error: null });
    expect(console_).toContain("What is your name? Ada");
    expect(console_).toContain("letters, was one word: ADA.");
    expect(report.names).toContain("name");
    expect(report.names).not.toContain("hometown");
    expect(http).toEqual([]);
  });

  test("with every level turned on: five questions, then a real POST with the prompt", async () => {
    const report = await run(full, ["Ada", "Phoenix", "coding", "Gina", "Desert"]);
    expect(report.ok).toBe(true);
    expect(console_).toContain("Everyone in Phoenix knew Ada was the best\nat coding.");
    expect(console_).toContain("where a saguaro cactus whispered an ancient secret.");
    expect(console_).toMatch(/Suddenly, .+ - and .+\./);
    expect(report.names).toEqual(expect.arrayContaining(["hometown", "hobby", "sidekick", "theme", "twist", "ending", "ai_story"]));
    expect(http).toHaveLength(1);
    expect(http[0]).toMatchObject({ method: "POST", url: API_URL, timeout: 30 });
    expect(http[0].headers).toEqual({ "Content-Type": "application/json" });
    const sent = JSON.parse(http[0].body);
    expect(Object.keys(sent)).toEqual(["prompt"]);
    expect(sent.prompt).toContain("the hero is named Ada, they are from Phoenix, they love coding, their best friend is Gina, the story is set in a desert world");
    expect(console_).toContain("--- Your AI-generated story ---\nAda met a talking javelina.");
  });

  test("Level 4 is generative: runs with the same answers differ", async () => {
    const endings = new Set();
    for (let i = 0; i < 8; i += 1) {
      await run(full, ["Ada", "Phoenix", "coding", "Gina", "space"]);
      endings.add(console_.match(/Suddenly, .*/)[0]);
    }
    expect(endings.size).toBeGreaterThan(1);
  });

  test("every run starts with fresh variables (the lesson relies on NameError)", async () => {
    await run(full, ["Ada", "Phoenix", "coding", "Gina", "space"]);
    const report = await run(starter, ["Bo"]);
    expect(report.names).not.toContain("hometown");
    expect(console_).not.toContain("Phoenix");
  });

  test.each([
    ["the server is busy", { status: 429, text: '{"error":"busy"}', headers: {} }],
    ["the server has an error", { status: 502, text: '{"error":"story_unavailable"}', headers: {} }],
    ["the network is blocked", { error: "network" }],
    ["the request times out", { error: "timeout" }],
  ])("when %s the program still finishes, with the friendly fallback line", async (_name, reply) => {
    httpReply = reply;
    const report = await run(full, ["Ada", "Phoenix", "coding", "Gina", "space"]);
    expect(report.ok).toBe(true);
    expect(console_).toContain("(AI unavailable right now - try again!)");
    expect(console_).not.toContain("Traceback");
  });

  test("leaving the space after a removed # gives Python's error plus a plain tip", async () => {
    const report = await run(starter.replace("# hometown = input", " hometown = input"), ["Ada"]);
    expect(report.ok).toBe(false);
    expect(report.error.type).toBe("IndentationError");
    expect(typeof report.error.line).toBe("number");
    expect(console_).toContain("IndentationError: unexpected indent");
    expect(console_).toContain("Tip: when you remove the # from a line, remove the space after it too");
  });

  test("a runtime error shows only the student's own lines", async () => {
    const report = await run('print("hi")\nprint(nme)\n');
    expect(report).toMatchObject({ ok: false, error: { type: "NameError", line: 2 } });
    expect(console_).toContain('File "main.py", line 2');
    expect(console_).not.toMatch(/learn_runner|pyodide/);
  });

  test("input() works inside the student's own functions, and in nested calls", async () => {
    const code = [
      "def ask(question):",
      "    return input(question).strip().title()",
      "",
      "def ask_twice():",
      "    return ask('first? ') + ' & ' + ask('second? ')",
      "",
      "print(ask_twice())",
      "print(len(input('third? ')))",
    ].join("\n");
    const report = await run(code, [" ada ", "bo", "xyz"]);
    expect(report.ok).toBe(true);
    expect(console_).toContain("Ada & Bo\n");
    expect(console_.trim().endsWith("3")).toBe(true);
  });

  test("Stop while a question is waiting ends the program without hanging", async () => {
    const report = await run('a = input("a? ")\nprint("after")\n', []);
    expect(report.ok).toBe(false);
    expect(report.error.type).toBe("EOFError");
    expect(console_).not.toContain("after");
  });

  test("the report names variables but never carries what the student typed", async () => {
    const report = await run(full, ["SecretName", "SecretTown", "x", "y", "space"]);
    expect(JSON.stringify(report)).not.toMatch(/SecretName|SecretTown/);
  });

  test("the requests stand-in behaves like requests for the calls lessons use", async () => {
    httpReply = { status: 404, text: '{"detail":"nope"}', headers: { "content-type": "application/json" } };
    const code = [
      "import requests",
      "r = requests.get('https://example.test/x', params={'a': 1}, timeout=(3, 7))",
      "print(r, r.ok, r.status_code, r.json()['detail'])",
      "try:",
      "    r.raise_for_status()",
      "except requests.HTTPError as e:",
      "    print('HTTPError', e.response.status_code)",
    ].join("\n");
    const report = await run(code);
    expect(report.ok).toBe(true);
    expect(console_).toContain("<Response [404]> False 404 nope\nHTTPError 404");
    expect(http[0]).toMatchObject({ method: "GET", url: "https://example.test/x?a=1", timeout: 7 });
  });
});
