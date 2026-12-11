import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import ClassroomSetup, { isSetUp } from "../admin/ClassroomSetup";
import {
  createGatewayKey,
  deleteClass,
  endAllSessions,
  getGatewayUsage,
  saveClass,
  setLearnModels,
  testLearnAi,
} from "../../../lib/learnApi";
import { ApiError } from "../../../lib/teamDashboardApi";

jest.mock("../../../lib/learnApi", () => ({
  ...jest.requireActual("../../../lib/learnApi"),
  saveClass: jest.fn(),
  deleteClass: jest.fn(),
  endAllSessions: jest.fn(),
  setLearnModels: jest.fn(),
  createGatewayKey: jest.fn(),
  getGatewayUsage: jest.fn(),
  testLearnAi: jest.fn(),
}));

const AUTH = { accessToken: "admin-token", orgId: "org-1" };
const CLASS = { slug: "morning", name: "Morning", lesson: "story", source: "admin", updated_at: "2026-12-09T20:00:00+00:00" };
const EMPTY = {
  disabled: false,
  env_disabled: false,
  effective: "on",
  events: [],
  lessons: [{ slug: "story", levels: 5 }],
  gateway_configured: false,
  gateway: { source: null, can_create: true },
  token_secret_configured: false,
  token_secret_source: null,
  models: ["gpt-oss-120b", "kimi-k2.7-code"],
  models_source: "default",
  model_choices: ["gpt-oss-120b", "kimi-k2.7-code", "muse-spark"],
};
const READY = {
  ...EMPTY,
  events: [CLASS],
  gateway_configured: true,
  gateway: { source: "admin", can_create: true, alias: "learn-classroom-1", max_budget: 5, expires_at: "2027-01-08T20:00:00+00:00" },
  token_secret_configured: true,
  token_secret_source: "admin",
};

const onConfig = jest.fn();
const onSnack = jest.fn();
const show = (config) =>
  render(<ClassroomSetup config={config} authRef={{ current: AUTH }} onConfig={onConfig} onSnack={onSnack} />);
/** Render, and open the "Set up" panel when it starts closed (it does once everything is ready). */
const showOpen = (config) => {
  const view = show(config);
  const summary = screen.getByRole("button", { name: /Set up/ });
  if (summary.getAttribute("aria-expanded") === "false") fireEvent.click(summary);
  return view;
};
const settle = () => act(async () => {});
const dialog = () => screen.getByRole("dialog");

beforeEach(() => {
  jest.clearAllMocks();
  getGatewayUsage.mockResolvedValue({ available: true, spend: 0.42, max_budget: 5 });
});

describe("ClassroomSetup — classes", () => {
  test("starts open with plain next steps when nothing is set up, and never mentions server secrets", () => {
    show(EMPTY);
    expect(isSetUp(EMPTY)).toBe(false);
    expect(screen.getByText(/No class yet\. Add one with a passcode/)).toBeVisible();
    expect(screen.getByText(/No AI key yet/)).toBeVisible();
    expect(document.body.textContent).not.toMatch(/fly secrets|LEARN_EVENTS|LEARN_TOKEN_SECRET/);
  });

  test("starts closed once a class and the AI are ready", async () => {
    show(READY);
    await settle();
    expect(isSetUp(READY)).toBe(true);
    expect(screen.getByText("1 class · AI ready")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Set up/ })).toHaveAttribute("aria-expanded", "false");
  });

  test("add a class: name, lesson and passcode go to the server, which answers with the new settings", async () => {
    saveClass.mockResolvedValue(READY);
    showOpen(EMPTY);
    fireEvent.click(screen.getByRole("button", { name: "Add a class" }));
    const add = within(dialog()).getByRole("button", { name: "Add class" });
    expect(add).toBeDisabled();
    fireEvent.change(within(dialog()).getByLabelText("Class name"), { target: { value: " Morning " } });
    fireEvent.change(within(dialog()).getByLabelText("Class passcode"), { target: { value: "otter" } });
    expect(add).toBeDisabled(); // too short
    fireEvent.change(within(dialog()).getByLabelText("Class passcode"), { target: { value: "  Blue   Otter 42 " } });
    fireEvent.click(add);
    await settle();
    expect(saveClass).toHaveBeenCalledWith(
      { slug: undefined, name: "Morning", lesson: "story", passcode: "Blue Otter 42" },
      AUTH
    );
    expect(onConfig).toHaveBeenCalledWith(READY);
    expect(onSnack).toHaveBeenCalledWith("Class added.", "success");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  test("a refused save keeps the dialog open with the server's reason and what was typed", async () => {
    saveClass.mockRejectedValue(
      new ApiError(409, { error: "passcode_in_use", message: "Another class already uses that passcode. Pick a different one." })
    );
    showOpen(EMPTY);
    fireEvent.click(screen.getByRole("button", { name: "Add a class" }));
    fireEvent.change(within(dialog()).getByLabelText("Class name"), { target: { value: "Afternoon" } });
    fireEvent.change(within(dialog()).getByLabelText("Class passcode"), { target: { value: "blue otter 42" } });
    fireEvent.click(within(dialog()).getByRole("button", { name: "Add class" }));
    await settle();
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Another class already uses that passcode");
    expect(within(dialog()).getByLabelText("Class name")).toHaveValue("Afternoon");
    expect(onConfig).not.toHaveBeenCalled();
    expect(onSnack).not.toHaveBeenCalled();
  });

  test("changing a class with the passcode left blank keeps the passcode", async () => {
    saveClass.mockResolvedValue(READY);
    showOpen(READY);
    fireEvent.click(screen.getByRole("button", { name: "Change Morning" }));
    fireEvent.change(within(dialog()).getByLabelText("Class name"), { target: { value: "Morning A" } });
    fireEvent.click(within(dialog()).getByRole("button", { name: "Save changes" }));
    await settle();
    expect(saveClass).toHaveBeenCalledWith({ slug: "morning", name: "Morning A", lesson: "story", passcode: "" }, AUTH);
  });

  test("deleting a class asks first", async () => {
    deleteClass.mockResolvedValue(EMPTY);
    showOpen(READY);
    fireEvent.click(screen.getByRole("button", { name: "Delete Morning" }));
    expect(deleteClass).not.toHaveBeenCalled();
    expect(dialog()).toHaveTextContent("anyone still in it is asked to join again");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Delete class" }));
    await settle();
    expect(deleteClass).toHaveBeenCalledWith("morning", AUTH);
    expect(onConfig).toHaveBeenCalledWith(EMPTY);
  });

  test("a class from a server setting is shown but cannot be changed here", async () => {
    showOpen({ ...READY, events: [{ ...CLASS, source: "server" }] });
    await settle();
    expect(screen.getByText("Server setting - can't be changed here")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change Morning" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete Morning" })).not.toBeInTheDocument();
  });

  test("sign everyone out asks first", async () => {
    endAllSessions.mockResolvedValue(READY);
    showOpen(READY);
    fireEvent.click(screen.getByRole("button", { name: "Sign everyone out" }));
    expect(endAllSessions).not.toHaveBeenCalled();
    fireEvent.click(within(dialog()).getByRole("button", { name: "Sign everyone out" }));
    await settle();
    expect(endAllSessions).toHaveBeenCalledWith(AUTH);
  });
});

describe("ClassroomSetup — the AI", () => {
  test("create the AI key with a spending limit; the key itself is never shown", async () => {
    createGatewayKey.mockResolvedValue(READY);
    showOpen(EMPTY);
    fireEvent.click(screen.getByRole("button", { name: "Create AI key" }));
    expect(dialog()).toHaveTextContent("You never see or copy the key");
    const limit = within(dialog()).getByLabelText("Spending limit (dollars)");
    expect(limit).toHaveValue(5);
    fireEvent.change(limit, { target: { value: "40" } });
    fireEvent.click(within(dialog()).getByRole("button", { name: "Create key" }));
    expect(createGatewayKey).not.toHaveBeenCalled(); // over the $25 ceiling
    fireEvent.change(limit, { target: { value: "10" } });
    fireEvent.click(within(dialog()).getByRole("button", { name: "Create key" }));
    await settle();
    expect(createGatewayKey).toHaveBeenCalledWith(10, AUTH);
    expect(onSnack).toHaveBeenCalledWith("AI key created.", "success");
  });

  test("a ready key shows what is spent and until when", async () => {
    showOpen(READY);
    await settle();
    expect(screen.getByText("✓ AI key is ready · $0.42 of $5.00 used · works until Jan 8")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replace AI key" })).toBeEnabled();
  });

  test("unknown spend is never shown as $0", async () => {
    getGatewayUsage.mockRejectedValue(new ApiError(500, null));
    showOpen(READY);
    await settle();
    expect(screen.getByText("✓ AI key is ready · $5.00 spending limit · works until Jan 8")).toBeInTheDocument();
  });

  test("a used-up limit says the AI has stopped", async () => {
    getGatewayUsage.mockResolvedValue({ available: true, spend: 5.01, max_budget: 5 });
    showOpen(READY);
    await settle();
    expect(screen.getByText(/spending limit is used up/)).toBeInTheDocument();
  });

  test("a server that cannot create keys says why and disables the button", () => {
    showOpen({ ...EMPTY, gateway: { source: null, can_create: false } });
    expect(screen.getByText(/This server can't create AI keys yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create AI key" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Test the AI" })).toBeDisabled();
  });

  test("Test the AI shows each model's result and a sample story", async () => {
    testLearnAi.mockResolvedValue({
      results: [
        { model: "gpt-oss-120b", ok: true, problem: null, seconds: 2.1, sample: "Sam and Rio found a robot." },
        { model: "kimi-k2.7-code", ok: false, problem: "timeout", seconds: 20, sample: "" },
        { model: "muse-spark", ok: false, problem: "http_429", seconds: 0.3, sample: "" },
      ],
    });
    showOpen(READY);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Test the AI" }));
    await settle();
    expect(testLearnAi).toHaveBeenCalledWith(AUTH);
    expect(screen.getByText("✓ gpt-oss-120b · answered in 2.1 s")).toBeInTheDocument();
    expect(screen.getByText("Sam and Rio found a robot.")).toBeInTheDocument();
    expect(screen.getByText("✗ kimi-k2.7-code · took too long (20 s)")).toBeInTheDocument();
    expect(screen.getByText("✗ muse-spark · refused (status 429) (0.3 s)")).toBeInTheDocument();
  });

  test("a test that cannot run is an error message, not a list of failures", async () => {
    testLearnAi.mockRejectedValue(new ApiError(0, null));
    showOpen(READY);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Test the AI" }));
    await settle();
    expect(onSnack).toHaveBeenCalledWith("The test couldn't run. Please try again.", "error");
    expect(screen.queryByLabelText("AI test results")).not.toBeInTheDocument();
  });

  test("reorder the models and save", async () => {
    setLearnModels.mockResolvedValue(READY);
    showOpen(READY);
    await settle();
    const save = screen.getByRole("button", { name: "Save AI order" });
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Move kimi-k2.7-code up" }));
    fireEvent.click(save);
    await settle();
    expect(setLearnModels).toHaveBeenCalledWith(["kimi-k2.7-code", "gpt-oss-120b"], AUTH);
  });

  test("at least one model must stay picked; muse-spark carries its training note", async () => {
    showOpen(READY);
    await settle();
    expect(screen.getByText(/muse-spark - prompts may be used by Meta/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: /gpt-oss-120b/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /kimi-k2.7-code/ }));
    expect(screen.getByRole("button", { name: "Save AI order" })).toBeDisabled();
  });

  test("server settings are shown as fixed", async () => {
    showOpen({ ...READY, gateway: { source: "server", can_create: false }, models_source: "server", token_secret_source: "server" });
    await settle();
    expect(screen.getByText(/AI key: set by a server setting/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /AI key$/ })).not.toBeInTheDocument();
    expect(screen.getByText("Fixed by a server setting (LEARN_AI_MODELS).")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save AI order" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign everyone out" })).not.toBeInTheDocument();
  });
});
