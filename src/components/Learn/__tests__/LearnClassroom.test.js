import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import LearnClassroom from "../LearnClassroom";
import { getLesson } from "../lessonRegistry";
import { getLearnStatus, joinClass, sendProgress } from "../../../lib/learnApi";
import { ApiError } from "../../../lib/teamDashboardApi";

jest.mock("../../../lib/learnApi", () => ({
  ...jest.requireActual("../../../lib/learnApi"),
  getLearnStatus: jest.fn(),
  joinClass: jest.fn(),
  sendProgress: jest.fn(),
}));
// The confetti library is loaded on demand; it has nothing to say in a test.
jest.mock("next/dynamic", () => () => () => null);

const lesson = getLesson("story");
const JOINED = {
  token: "class-token",
  expires_at: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
  event: "test-class",
  lesson: "story",
  first_name: "Ada",
};

// Stands in for public/learn/worker.js: records what the page sends and lets
// the test play the worker's side of the conversation.
class FakeWorker {
  constructor(url) {
    this.url = url;
    this.sent = [];
    this.terminated = false;
    FakeWorker.instances.push(this);
  }

  postMessage(message) {
    this.sent.push(message);
  }

  terminate() {
    this.terminated = true;
  }

  emit(data) {
    act(() => this.onmessage({ data }));
  }
}
FakeWorker.instances = [];
const worker = () => FakeWorker.instances[FakeWorker.instances.length - 1];

beforeEach(() => {
  jest.clearAllMocks();
  window.sessionStorage.clear();
  FakeWorker.instances = [];
  global.Worker = FakeWorker;
  Element.prototype.scrollIntoView = jest.fn(); // not implemented by jsdom
  getLearnStatus.mockResolvedValue({ disabled: false });
  joinClass.mockResolvedValue(JOINED);
  sendProgress.mockResolvedValue({ ok: true });
});

afterEach(() => {
  delete global.Worker;
});

async function join() {
  render(<LearnClassroom lesson={lesson} />);
  fireEvent.change(await screen.findByLabelText("Your first name"), { target: { value: "Ada" } });
  fireEvent.change(screen.getByLabelText("Class passcode"), { target: { value: "test-passcode-123" } });
  fireEvent.click(screen.getByRole("button", { name: "Join" }));
  await screen.findByText(/Hi, Ada!/);
  worker().emit({ type: "ready" });
}

const runButton = () => screen.getByRole("button", { name: "Run" });

describe("LearnClassroom", () => {
  test("asks for a first name and the class passcode, and says what is kept", async () => {
    render(<LearnClassroom lesson={lesson} />);
    expect(await screen.findByRole("heading", { name: "Join your class" })).toBeInTheDocument();
    expect(screen.getByText(/shown to your teacher during class and deleted within a day/)).toBeInTheDocument();
    expect(screen.getByText(/it is not a password/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join" })).toBeDisabled();
    expect(FakeWorker.instances).toHaveLength(0); // Python is not downloaded until someone joins
  });

  test("a wrong passcode shows the server's friendly sentence and stays on the join box", async () => {
    joinClass.mockRejectedValue(
      new ApiError(401, { error: "invalid_passcode", message: "That passcode didn't work. Check the board and try again." })
    );
    render(<LearnClassroom lesson={lesson} />);
    fireEvent.change(await screen.findByLabelText("Your first name"), { target: { value: "Ada" } });
    fireEvent.change(screen.getByLabelText("Class passcode"), { target: { value: "nope" } });
    fireEvent.click(screen.getByRole("button", { name: "Join" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That passcode didn't work");
    expect(joinClass).toHaveBeenCalledWith({ firstName: "Ada", passcode: "nope" });
    expect(screen.queryByText(/Hi, Ada!/)).not.toBeInTheDocument();
  });

  test("the passcode is never checked in the page: the server is always asked", async () => {
    await join();
    expect(joinClass).toHaveBeenCalledTimes(1);
  });

  test("turned off: says so, and never shows the join box", async () => {
    getLearnStatus.mockResolvedValue({ disabled: true });
    render(<LearnClassroom lesson={lesson} />);
    expect(await screen.findByText("This activity is turned off right now")).toBeInTheDocument();
    expect(screen.queryByLabelText("Class passcode")).not.toBeInTheDocument();
  });

  test("a failed status check is a Retry, never 'turned off'", async () => {
    getLearnStatus.mockRejectedValueOnce(new ApiError(500, null));
    render(<LearnClassroom lesson={lesson} />);
    expect(await screen.findByText("We couldn't reach the class server")).toBeInTheDocument();
    expect(screen.queryByText(/turned off/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Join your class" })).toBeInTheDocument();
  });

  test("after joining: Python loads from this site and Run sends the code with the class token", async () => {
    await join();
    const init = worker().sent[0];
    expect(worker().url).toMatch(/^\/learn\/worker\.js\?v=/);
    expect(init).toMatchObject({ type: "init", pyodideUrl: "/pyodide/0.29.5/", assetsUrl: "/learn/" });
    fireEvent.click(runButton());
    const run = worker().sent.find((m) => m.type === "run");
    expect(run.token).toBe("class-token");
    expect(run.code).toContain('name = input("What is your name? ")');
    expect(run.code).toContain("/api/learn/ai/generate");
  });

  test("input() shows the question with a box, and the answer goes back to Python", async () => {
    await join();
    fireEvent.click(runButton());
    worker().emit({ type: "input-request", prompt: "What is your name? " });
    const box = await screen.findByLabelText("What is your name?");
    fireEvent.change(box, { target: { value: "Ada" } });
    fireEvent.submit(box.closest("form"));
    expect(worker().sent[worker().sent.length - 1]).toEqual({ type: "input", value: "Ada" });
    expect(screen.getByRole("log")).toHaveTextContent("What is your name? Ada");
  });

  test("a clean first run earns Level 1 and celebrates it once", async () => {
    await join();
    fireEvent.click(runButton());
    worker().emit({ type: "output", items: [["out", "Once upon a time, Ada...\n"]] });
    worker().emit({ type: "done", report: { ok: true, error: null, names: ["name"] } });
    expect(await screen.findByRole("heading", { name: "LEVEL 1 UNLOCKED!" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Go to Level 2 →" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(runButton());
    worker().emit({ type: "done", report: { ok: true, error: null, names: ["name"] } });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Levels" })).toHaveTextContent("Level 2: Remove the #");
  });

  test("a story from the AI earns Level 5 and is shown", async () => {
    await join();
    fireEvent.click(runButton());
    worker().emit({ type: "api", ok: true, status: 200, story: "Ada and the talking javelina." });
    worker().emit({
      type: "done",
      report: { ok: true, error: null, names: ["name", "hometown", "hobby", "sidekick", "theme", "twist", "ai_story"] },
    });
    for (const title of ["LEVEL 1 UNLOCKED!", "LEVEL 2 UNLOCKED!", "LEVEL 3 UNLOCKED!", "LEVEL 4 UNLOCKED!"]) {
      expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /Go to Level/ }));
    }
    expect(await screen.findByRole("heading", { name: "LEVEL 5 COMPLETE!" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "See my story →" }));
    expect(screen.getByRole("heading", { name: /Your AI-written story/ })).toBeInTheDocument();
    expect(screen.getAllByText("Ada and the talking javelina.").length).toBeGreaterThan(0);
    expect(screen.getByText(/All five levels done!/)).toBeInTheDocument();
  });

  test("when the AI call fails the student is told why, kindly - their code hides the error", async () => {
    await join();
    fireEvent.click(runButton());
    worker().emit({ type: "api", ok: false, status: 502, code: "story_unavailable", message: "The AI couldn't write a story just now. Run it again in a moment." });
    worker().emit({ type: "done", report: { ok: true, error: null, names: ["name", "ai_story"] } });
    fireEvent.click(await screen.findByRole("button", { name: /Go to Level 2/ }));
    expect(screen.getByRole("heading", { name: "The AI didn't answer this time" })).toBeInTheDocument();
    expect(screen.getByText(/Run it again in a moment/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /LEVEL 5/ })).not.toBeInTheDocument();
  });

  test("an error marks the line and never celebrates", async () => {
    await join();
    fireEvent.click(runButton());
    worker().emit({ type: "output", items: [["err", "IndentationError: unexpected indent\n"]] });
    worker().emit({ type: "done", report: { ok: false, error: { type: "IndentationError", line: 43 }, names: [] } });
    expect(screen.getByRole("log")).toHaveTextContent("IndentationError");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("turned off in the middle of class: says so and keeps the student's code", async () => {
    await join();
    fireEvent.change(screen.getByLabelText("Your Python code"), { target: { value: "print('mine')" } });
    fireEvent.click(runButton());
    worker().emit({ type: "api", ok: false, status: 503, code: "disabled" });
    worker().emit({ type: "done", report: { ok: true, error: null, names: [] } });
    expect(await screen.findByText("This activity is turned off right now")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    await screen.findByText(/Hi, Ada!/);
    expect(screen.getByLabelText("Your Python code")).toHaveValue("print('mine')");
  });

  test("an ended class token asks them to join again and keeps their code", async () => {
    await join();
    fireEvent.change(screen.getByLabelText("Your Python code"), { target: { value: "print('mine')" } });
    fireEvent.click(runButton());
    worker().emit({ type: "api", ok: false, status: 401, code: "token_expired" });
    worker().emit({ type: "done", report: { ok: true, error: null, names: [] } });
    expect(await screen.findByText(/Your class session ended/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Your first name"), { target: { value: "Ada" } });
    fireEvent.change(screen.getByLabelText("Class passcode"), { target: { value: "test-passcode-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Join" }));
    await screen.findByText(/Hi, Ada!/);
    expect(screen.getByLabelText("Your Python code")).toHaveValue("print('mine')");
  });

  test("Stop ends the running program by replacing the worker", async () => {
    await join();
    const first = worker();
    fireEvent.click(runButton());
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(first.terminated).toBe(true);
    expect(worker()).not.toBe(first);
    expect(screen.getByRole("log")).toHaveTextContent("Stopped.");
  });

  test("'I need help' is a toggle the teacher's view can see", async () => {
    await join();
    const help = screen.getByRole("button", { name: /I need help/ });
    expect(help).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(help);
    expect(screen.getByRole("button", { name: /Help is on the way/ })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() =>
      expect(sendProgress).toHaveBeenCalledWith("class-token", expect.objectContaining({ help: true })),
      { timeout: 4000 } // sends are spaced out so a busy student can't flood the server
    );
  });

  test("progress never includes the student's code, answers or story", async () => {
    await join();
    fireEvent.click(runButton());
    worker().emit({ type: "api", ok: true, status: 200, story: "SECRET-STORY" });
    worker().emit({ type: "done", report: { ok: true, error: null, names: ["name"] } });
    await waitFor(() => expect(sendProgress).toHaveBeenCalled(), { timeout: 4000 });
    sendProgress.mock.calls.forEach(([, fields]) => {
      expect(Object.keys(fields).sort()).toEqual(
        ["error_streak", "help", "last_error", "level", "runs", "state", "stuck_seconds"].sort()
      );
      expect(JSON.stringify(fields)).not.toMatch(/SECRET-STORY|input\(|print\(/);
    });
  });

  test("'Not Ada? Start over' forgets the student on this laptop", async () => {
    await join();
    fireEvent.click(screen.getByRole("button", { name: /Not Ada\? Start over/ }));
    expect(await screen.findByRole("heading", { name: "Join your class" })).toBeInTheDocument();
    expect(window.sessionStorage.getItem("ohack.learn.session")).toBeNull();
  });
});
