import { renderHook, act } from "@testing-library/react";
import { useLearnProgress } from "../useLearnProgress";
import { sendProgress } from "../../../lib/learnApi";
import { ApiError } from "../../../lib/teamDashboardApi";

jest.mock("../../../lib/learnApi", () => ({
  ...jest.requireActual("../../../lib/learnApi"),
  sendProgress: jest.fn(),
}));

const snap = (over = {}) => ({
  level: 0,
  state: "editing",
  last_error: null,
  error_streak: 0,
  runs: 0,
  help: false,
  ...over,
});
const flush = async (ms) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
    await Promise.resolve();
  });
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-12-11T18:00:00Z"));
  sendProgress.mockReset().mockResolvedValue({ ok: true });
});
afterEach(() => jest.useRealTimers());

const mount = (props) =>
  renderHook((p) => useLearnProgress(p), {
    initialProps: { token: "tok", snapshot: snap(), levelAt: Date.now(), onRejected: jest.fn(), ...props },
  });

describe("useLearnProgress", () => {
  test("sends once on join, with how long since the last level", async () => {
    mount({ levelAt: Date.now() - 42000 });
    await flush(10);
    expect(sendProgress).toHaveBeenCalledTimes(1);
    expect(sendProgress).toHaveBeenCalledWith("tok", { ...snap(), stuck_seconds: 42 });
  });

  test("sends again when something changes - but spaced out, with only the latest state", async () => {
    const hook = mount();
    await flush(10);
    hook.rerender({ token: "tok", snapshot: snap({ state: "running", runs: 1 }), levelAt: Date.now(), onRejected: jest.fn() });
    hook.rerender({ token: "tok", snapshot: snap({ state: "answering", runs: 1 }), levelAt: Date.now(), onRejected: jest.fn() });
    hook.rerender({ token: "tok", snapshot: snap({ state: "editing", runs: 1, level: 1 }), levelAt: Date.now(), onRejected: jest.fn() });
    await flush(1000);
    expect(sendProgress).toHaveBeenCalledTimes(1);
    await flush(2000);
    expect(sendProgress).toHaveBeenCalledTimes(2);
    expect(sendProgress.mock.calls[1][1]).toMatchObject({ level: 1, state: "editing", runs: 1 });
  });

  test("re-rendering with the same facts sends nothing new", async () => {
    const hook = mount();
    await flush(10);
    for (let i = 0; i < 20; i += 1) {
      hook.rerender({ token: "tok", snapshot: snap(), levelAt: Date.now(), onRejected: jest.fn() });
    }
    await flush(5000);
    expect(sendProgress).toHaveBeenCalledTimes(1);
  });

  test("keeps the student 'active' with a heartbeat every 20 seconds", async () => {
    mount();
    await flush(10);
    await flush(61000);
    expect(sendProgress).toHaveBeenCalledTimes(4);
  });

  test("no heartbeat while the tab is hidden", async () => {
    mount();
    await flush(10);
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    await flush(61000);
    expect(sendProgress).toHaveBeenCalledTimes(1);
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
    expect(sendProgress).toHaveBeenCalledTimes(2);
  });

  test("sends nothing without a class token", async () => {
    mount({ token: null });
    await flush(60000);
    expect(sendProgress).not.toHaveBeenCalled();
  });

  test.each([
    [new ApiError(401, { error: "token_expired" }), "token_expired"],
    [new ApiError(503, { error: "disabled" }), "disabled"],
  ])("tells the page when the server ends the session or turns it off", async (error, code) => {
    const onRejected = jest.fn();
    sendProgress.mockRejectedValue(error);
    mount({ onRejected });
    await flush(10);
    expect(onRejected).toHaveBeenCalledWith(code);
  });

  test("a network blip or a busy server is ignored - the next send catches up", async () => {
    const onRejected = jest.fn();
    sendProgress.mockRejectedValueOnce(new ApiError(0, { error: "network" })).mockRejectedValueOnce(new ApiError(429, { error: "rate_limited" }));
    mount({ onRejected });
    await flush(10);
    await flush(21000);
    expect(onRejected).not.toHaveBeenCalled();
    expect(sendProgress).toHaveBeenCalledTimes(2);
  });
});
