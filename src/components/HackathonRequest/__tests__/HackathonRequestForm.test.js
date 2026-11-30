import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import HackathonRequestForm from "../HackathonRequestForm";

// lib/ga calls window.gtag, which doesn't exist in jsdom.
jest.mock("../../../lib/ga", () => ({ event: jest.fn() }));

// jsdom doesn't implement scrollIntoView; the form calls it on every step.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = jest.fn();
}

// The full-journey tests drive a 5-step wizard with userEvent; each one
// takes 3-5s on this box, right at Jest's 5s default. Give the file room.
jest.setTimeout(15000);

const DRAFT_KEY = "ohack-hack-request-draft-v1";

const renderForm = (props = {}) =>
  render(
    <HackathonRequestForm
      onSubmit={jest.fn().mockResolvedValue("abc123def")}
      {...props}
    />,
  );

// Step 1 -> step 5 with the required fields, leaving the call date blank on
// purpose (it is optional now).
async function goToStep5(
  user,
  orgNameLabel = /School, club, or department name/,
) {
  await user.type(
    screen.getByLabelText(orgNameLabel),
    "Test University Hack Club",
  );
  await user.type(screen.getByLabelText(/Your name/), "Test Organizer");
  await user.type(screen.getByLabelText(/^Email/), "test@example.edu");
  await user.click(screen.getByRole("button", { name: "Continue" }));

  await user.click(screen.getByLabelText(/Expected Participant Count/));
  await user.click(
    await screen.findByRole("option", { name: "Up to ~25 participants" }),
  );
  await user.click(screen.getByLabelText(/Students from/));
  await user.click(screen.getByLabelText(/Social Impact/));
  await user.type(screen.getByLabelText(/Location \(City/), "Tempe, AZ, USA");
  await user.click(screen.getByRole("button", { name: "Continue" }));

  await user.click(screen.getByLabelText(/Yes, we have a complete list/));
  await user.click(screen.getByLabelText(/Local to our event location/));
  await user.click(screen.getByRole("button", { name: "Continue" }));

  // Step 4 (responsibilities) has defaults and no validation — straight through.
  await user.click(screen.getByRole("button", { name: "Continue" }));
}

describe("HackathonRequestForm quick wins", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("starts the budget at $0 for a university host", async () => {
    const user = userEvent.setup();
    renderForm();
    await goToStep5(user);

    expect(
      await screen.findByText("Funding you have in mind: $0"),
    ).toBeInTheDocument();
  });

  it("bumps the budget to $15,000 when the host is a company", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole("radio", { name: /Company/ }));
    await goToStep5(user, /Organization name/);

    expect(
      await screen.findByText("Suggested budget: $15,000"),
    ).toBeInTheDocument();
  });

  it("drops the budget back to $0 when a company host switches to a university", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole("radio", { name: /Company/ }));
    await user.click(screen.getByRole("radio", { name: /University/ }));
    await goToStep5(user);

    expect(
      await screen.findByText("Funding you have in mind: $0"),
    ).toBeInTheDocument();
  });

  it("starts a college-funded club at $8,000 and goes back to $0 on No", async () => {
    const user = userEvent.setup();
    renderForm();
    await goToStep5(user);

    const funding = screen.getByRole("radiogroup", {
      name: /budget from your college or department/,
    });
    await user.click(within(funding).getByRole("radio", { name: "Yes" }));
    expect(
      await screen.findByText("Funding you have in mind: $8,000"),
    ).toBeInTheDocument();

    await user.click(within(funding).getByRole("radio", { name: "No" }));
    expect(
      await screen.findByText("Funding you have in mind: $0"),
    ).toBeInTheDocument();
  });

  it("does not ask a company about college funding", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole("radio", { name: /Company/ }));
    await goToStep5(user, /Organization name/);

    expect(
      screen.queryByRole("radiogroup", {
        name: /budget from your college or department/,
      }),
    ).not.toBeInTheDocument();
  });

  it("lets step 2 through with no call date picked", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(
      screen.getByLabelText(/School, club, or department name/),
      "Test University Hack Club",
    );
    await user.type(screen.getByLabelText(/Your name/), "Test Organizer");
    await user.type(screen.getByLabelText(/^Email/), "test@example.edu");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await user.click(screen.getByLabelText(/Expected Participant Count/));
    await user.click(
      await screen.findByRole("option", { name: "Up to ~25 participants" }),
    );
    await user.click(screen.getByLabelText(/Students from/));
    await user.click(screen.getByLabelText(/Social Impact/));
    await user.type(screen.getByLabelText(/Location \(City/), "Tempe, AZ, USA");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    // Step 3 heading shows we got past step 2 without a call date.
    expect(
      screen.getByRole("heading", { name: /nonprofit/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Must be a Friday/)).not.toBeInTheDocument();
  });

  it("restores a saved draft on the create form", async () => {
    window.localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        companyName: "Draft Club",
        contactName: "Draft Person",
      }),
    );
    renderForm();

    await waitFor(() =>
      expect(
        screen.getByLabelText(/School, club, or department name/),
      ).toHaveValue("Draft Club"),
    );
    expect(screen.getByLabelText(/Your name/)).toHaveValue("Draft Person");
  });

  it("lets a returning organizer throw the restored draft away", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ companyName: "Draft Club" }),
    );
    renderForm();

    await user.click(await screen.findByRole("button", { name: "Start over" }));

    expect(
      screen.getByLabelText(/School, club, or department name/),
    ).toHaveValue("");
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Start over" }),
    ).not.toBeInTheDocument();
  });

  it("does not save a draft or show the restore notice on an untouched form", async () => {
    renderForm();

    await waitFor(() =>
      expect(
        screen.getByLabelText(/School, club, or department name/),
      ).toHaveValue(""),
    );
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Start over" }),
    ).not.toBeInTheDocument();
  });

  it("drops a call date that has gone stale in the saved draft", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        companyName: "Draft Club",
        preferredDate: "2020-01-03T12:00:00.000Z",
      }),
    );
    renderForm();
    await waitFor(() =>
      expect(
        screen.getByLabelText(/School, club, or department name/),
      ).toHaveValue("Draft Club"),
    );

    // Typing re-saves the draft; the stale date must not come back with it.
    await user.type(screen.getByLabelText(/Your name/), "A");
    await waitFor(() =>
      expect(
        JSON.parse(window.localStorage.getItem(DRAFT_KEY)).contactName,
      ).toBe("A"),
    );
    expect(
      JSON.parse(window.localStorage.getItem(DRAFT_KEY)).preferredDate,
    ).toBeNull();
  });

  it("does not restore a draft in edit mode", async () => {
    window.localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ companyName: "Draft Club" }),
    );
    renderForm({
      isEdit: true,
      initialData: {
        organizationType: "university",
        companyName: "Saved Request Org",
        contactName: "Saved Person",
        contactEmail: "saved@example.edu",
        contactPhone: "",
      },
    });

    expect(
      screen.getByLabelText(/School, club, or department name/),
    ).toHaveValue("Saved Request Org");
  });

  it("shows a success panel with the edit link after submitting", async () => {
    const user = userEvent.setup();
    const onSubmit = jest.fn().mockResolvedValue("abc123def");
    renderForm({ onSubmit });
    await goToStep5(user);

    await user.click(screen.getByLabelText(/I agree to be contacted/));
    await user.click(screen.getByLabelText(/at least 2 months of/));
    await user.click(screen.getByRole("button", { name: "Submit Request" }));

    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: /Request received/ }),
      ).toBeInTheDocument(),
    );
    const editLink = screen.getByRole("link", { name: "Edit your request" });
    expect(editLink).toHaveAttribute("href", "/hack/request/abc123def");
    expect(screen.getByRole("link", { name: "host playbook" })).toHaveAttribute(
      "href",
      "https://opportunity-hack.github.io/Runbook/docs/Runbook/pre-work/",
    );
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
  });
});
