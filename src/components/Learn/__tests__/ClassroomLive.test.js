import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import ClassroomLive, { POLL_MS } from "../admin/ClassroomLive";
import {
  clearRoster,
  getGatewayUsage,
  getLearnConfig,
  getRoster,
  setKillSwitch,
} from "../../../lib/learnApi";
import { ApiError } from "../../../lib/teamDashboardApi";

jest.mock("../../../lib/learnApi", () => ({
  ...jest.requireActual("../../../lib/learnApi"),
  getLearnConfig: jest.fn(),
  getRoster: jest.fn(),
  clearRoster: jest.fn(),
  setKillSwitch: jest.fn(),
  getGatewayUsage: jest.fn(),
}));

const CONFIG = {
  disabled: false,
  env_disabled: false,
  effective: "on",
  events: [{ slug: "test-class", name: "Test class", lesson: "story", source: "admin", updated_at: null }],
  lessons: [{ slug: "story", levels: 5 }],
  gateway_configured: true,
  gateway: { source: "admin", can_create: true, alias: "learn-classroom-x", max_budget: 5 },
  token_secret_configured: true,
  token_secret_source: "admin",
  models: ["gpt-oss-120b", "kimi-k2.7-code"],
  models_source: "default",
  model_choices: ["gpt-oss-120b", "kimi-k2.7-code", "muse-spark"],
};
const NOW = "2026-12-11T18:00:00+00:00";
const student = (id, over = {}) => ({
  id,
  first_name: id,
  level: 1,
  state: "editing",
  last_error: null,
  error_streak: 0,
  runs: 2,
  stories: 0,
  help: false,
  stuck_seconds: 5,
  joined_at: "2026-12-11T17:50:00+00:00",
  last_seen: "2026-12-11T17:59:55+00:00",
  active: true,
  ...over,
});
const roster = (students) => ({
  event: "test-class",
  lesson: "story",
  levels: 5,
  server_time: NOW,
  counts: { joined: students.length, active: students.filter((s) => s.active).length, help: 0 },
  students,
});

const AUTH = { accessToken: "admin-token", orgId: "org-1" };
const onSnack = jest.fn();
const settle = async (ms = 0) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
    await Promise.resolve();
    await Promise.resolve();
  });
};
const mount = async (props = {}) => {
  const view = render(<ClassroomLive {...AUTH} onSnack={onSnack} {...props} />);
  await settle();
  await settle();
  return view;
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  getLearnConfig.mockResolvedValue(CONFIG);
  getGatewayUsage.mockResolvedValue({ available: false, spend: null, max_budget: null });
  getRoster.mockResolvedValue(roster([student("Ada"), student("Bo", { help: true })]));
});
afterEach(() => jest.useRealTimers());

describe("ClassroomLive", () => {
  test("shows who is on, by level, with whoever needs help first", async () => {
    await mount();
    expect(getRoster).toHaveBeenCalledWith("test-class", AUTH);
    const rows = within(screen.getByRole("table", { name: "Students in this class" })).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Bo");
    expect(rows[1]).toHaveTextContent("Raised hand");
    expect(rows[2]).toHaveTextContent("Ada");
    expect(rows[2]).toHaveTextContent("Level 2");
    expect(screen.getByText("Active now").previousSibling).toHaveTextContent("2");
    expect(screen.getByText("Need help").previousSibling).toHaveTextContent("1");
  });

  test("refreshes every 3 seconds", async () => {
    await mount();
    expect(getRoster).toHaveBeenCalledTimes(1);
    await settle(POLL_MS);
    await settle(POLL_MS);
    expect(getRoster).toHaveBeenCalledTimes(3);
  });

  test("a failed refresh keeps the last list and says it is reconnecting - never an empty class", async () => {
    await mount();
    getRoster.mockRejectedValue(new ApiError(500, null));
    await settle(POLL_MS);
    expect(screen.getByRole("status")).toHaveTextContent("Reconnecting");
    expect(screen.getByRole("table")).toHaveTextContent("Ada");
    expect(screen.queryByText(/Nobody has joined/)).not.toBeInTheDocument();
  });

  test("a failed FIRST load is not shown as 'nobody has joined'", async () => {
    getRoster.mockRejectedValue(new ApiError(0, null));
    await mount();
    expect(screen.getByText(/couldn't be loaded yet/)).toBeInTheDocument();
    expect(screen.queryByText(/Nobody has joined/)).not.toBeInTheDocument();
  });

  test("an empty class says how students get in", async () => {
    getRoster.mockResolvedValue(roster([]));
    await mount();
    expect(screen.getByText("Nobody has joined this class yet.")).toBeInTheDocument();
  });

  test("stops asking while the tab is hidden", async () => {
    await mount();
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    await settle(POLL_MS * 4);
    expect(getRoster).toHaveBeenCalledTimes(1);
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  });

  test("a new access token (tab refocus) does not restart the polling", async () => {
    const view = await mount();
    view.rerender(<ClassroomLive accessToken="rotated-token" orgId="org-1" onSnack={onSnack} />);
    await settle();
    expect(getRoster).toHaveBeenCalledTimes(1);
    expect(getLearnConfig).toHaveBeenCalledTimes(1);
    await settle(POLL_MS);
    expect(getRoster).toHaveBeenLastCalledWith("test-class", { accessToken: "rotated-token", orgId: "org-1" });
  });

  test("turning the classroom off asks first, then saves", async () => {
    setKillSwitch.mockResolvedValue({ ...CONFIG, disabled: true, effective: "off" });
    await mount();
    expect(screen.getByRole("heading", { name: "Classroom is ON" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "Classroom on or off" }));
    expect(setKillSwitch).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Turn off" }));
    await settle();
    expect(setKillSwitch).toHaveBeenCalledWith(true, AUTH);
    // The confirm dialog is still fading out, which hides the page from the role query.
    expect(screen.getByText("Classroom is OFF")).toBeInTheDocument();
    expect(onSnack).toHaveBeenCalledWith("Classroom turned off.", "success");
  });

  test("cancelling the confirmation changes nothing", async () => {
    await mount();
    fireEvent.click(screen.getByRole("switch", { name: "Classroom on or off" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(setKillSwitch).not.toHaveBeenCalled();
  });

  test("off by server setting: says so and the switch cannot turn it back on", async () => {
    getLearnConfig.mockResolvedValue({ ...CONFIG, env_disabled: true, effective: "off" });
    await mount();
    expect(screen.getByRole("heading", { name: "Classroom is OFF" })).toBeInTheDocument();
    expect(screen.getByText(/Turned off by a server setting/)).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Classroom on or off" })).toBeDisabled();
  });

  test("the status card says what is ready and points at Set up for what is not", async () => {
    getLearnConfig.mockResolvedValue({ ...CONFIG, gateway_configured: false, gateway: { source: null, can_create: true } });
    await mount();
    expect(screen.getByText("✓ Classes ready: Test class")).toBeInTheDocument();
    expect(screen.getByText("✗ No AI key yet - create one under Set up")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/fly secrets|LEARN_EVENTS|LEARN_TOKEN_SECRET/);
  });

  test("Clear roster asks first, then clears that class", async () => {
    clearRoster.mockResolvedValue({ event: "test-class", removed: 2 });
    await mount();
    fireEvent.click(screen.getByRole("button", { name: "Clear roster" }));
    expect(clearRoster).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Clear roster" }));
    await settle();
    expect(clearRoster).toHaveBeenCalledWith("test-class", AUTH);
    expect(onSnack).toHaveBeenCalledWith("Roster cleared (2 removed).", "success");
  });

  test("settings that fail to load are a Retry, not 'the classroom is off'", async () => {
    getLearnConfig.mockRejectedValueOnce(new ApiError(500, null));
    await mount();
    expect(screen.getByText(/does not mean the classroom is off/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await settle();
    await settle();
    expect(screen.getByRole("heading", { name: "Classroom is ON" })).toBeInTheDocument();
  });

  test("no class set up yet: says how to add one and asks for no roster", async () => {
    getLearnConfig.mockResolvedValue({ ...CONFIG, events: [] });
    await mount();
    expect(screen.getByText(/No class is set up yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add a class" })).toBeVisible(); // Set up starts open
    expect(getRoster).not.toHaveBeenCalled();
  });
});
