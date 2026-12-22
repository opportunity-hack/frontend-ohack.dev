/**
 * The rescue path: a quarantined submission shows why it was flagged and
 * can be put back in the inbox with the status select that was already
 * there. A submission from before scoring shows no empty section.
 */
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";

jest.mock("../AdminEmailCompose", () => ({
  __esModule: true,
  default: () => null,
}));

import ContactSubmissionDetailDialog from "../ContactSubmissionDetailDialog";

const base = {
  id: "sub-1",
  firstName: "Alex",
  lastName: "Example",
  email: "alex@example.org",
  organization: "Example Food Bank",
  inquiryType: "nonprofit",
  message: "We would like to take part in the next hackathon.",
  timestamp: "2026-12-01T12:00:00Z",
};

const renderDialog = (submission, onSave = jest.fn()) => {
  render(
    <ContactSubmissionDetailDialog
      open
      onClose={jest.fn()}
      submission={submission}
      onSave={onSave}
      accessToken="test-token"
      orgId="test-org"
      onRefresh={jest.fn()}
    />,
  );
  return onSave;
};

describe("ContactSubmissionDetailDialog spam signals", () => {
  it("shows the evidence and rescues a quarantined message to New", async () => {
    const onSave = renderDialog({
      ...base,
      status: "spam",
      spamScore: 8,
      recaptchaScore: 0.3,
      spamReasons: ["honeypot_filled", "fast_submit"],
    });

    expect(screen.getByText("Spam Signals")).toBeInTheDocument();
    expect(screen.getByText("honeypot_filled")).toBeInTheDocument();
    expect(screen.getByText("fast_submit")).toBeInTheDocument();
    expect(screen.getByText("8")).toBeInTheDocument();
    expect(screen.getByText("0.3")).toBeInTheDocument();
    expect(
      screen.getByText(/real person\? set status to new/i),
    ).toBeInTheDocument();

    fireEvent.mouseDown(document.querySelector(".MuiSelect-select"));
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "New",
      "Suspect",
      "Responded",
      "Spam",
    ]);
    fireEvent.click(screen.getByRole("option", { name: "New" }));
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

    expect(onSave).toHaveBeenCalledWith({
      id: "sub-1",
      status: "new",
      adminNotes: "",
    });
  });

  it("shows no signals section for a submission from before scoring", () => {
    renderDialog({ ...base, status: "new" });
    expect(screen.queryByText("Spam Signals")).not.toBeInTheDocument();
    expect(screen.queryByText(/real person\?/i)).not.toBeInTheDocument();
  });

  it("still offers the rescue hint for suspect with no evidence fields", () => {
    renderDialog({ ...base, status: "suspect" });
    expect(screen.queryByText("Spam Signals")).not.toBeInTheDocument();
    expect(
      screen.getByText(/real person\? set status to new/i),
    ).toBeInTheDocument();
  });
});

describe("ContactSubmissionDetailDialog sender login", () => {
  it("shows which login sent it, next to the reply address", () => {
    renderDialog({
      ...base,
      status: "new",
      authUserId: "propel-uuid-1",
      authEmail: "alex.personal@example.com",
    });
    expect(screen.getByText("Signed in as")).toBeInTheDocument();
    expect(screen.getByText("alex.personal@example.com")).toBeInTheDocument();
    expect(screen.getByText("alex@example.org")).toBeInTheDocument();
  });

  it("shows no empty row for a submission from before sign-in", () => {
    renderDialog({ ...base, status: "new" });
    expect(screen.queryByText("Signed in as")).not.toBeInTheDocument();
  });
});
