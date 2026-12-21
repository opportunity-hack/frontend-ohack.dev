/**
 * /contact spam signals.
 *
 * The contract these tests hold: the browser only reports signals
 * (ohx_ref_2, formElapsedMs) and never judges them. A filled decoy field
 * still submits, a quarantined 201 still shows the normal success, and
 * the only thing that blocks a sender here is the form's own validation.
 * Scoring and quarantine live on the backend, where a wrong call can be
 * rescued from the admin list.
 */
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import axios from "axios";

// Same reCAPTCHA mock as LeadForm's tests: the page's default export wraps
// the form in ReCaptchaProvider, so the provider export has to exist too.
jest.mock("react-google-recaptcha-v3", () => ({
  useGoogleReCaptcha: () => ({
    executeRecaptcha: jest.fn().mockResolvedValue("mock-recaptcha-token"),
  }),
  GoogleReCaptchaProvider: ({ children }) => <>{children}</>,
}));
jest.mock("axios", () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));
jest.mock("../../lib/ga", () => ({
  trackEvent: jest.fn(),
  initFacebookPixel: jest.fn(),
}));

import ContactPage from "../../pages/contact/index";

const decoy = () => document.querySelector('input[name="ohx_ref_2"]');

const fillValidForm = (
  message = "We run a food bank and would love to take part.",
) => {
  fireEvent.change(screen.getByLabelText(/first name/i), {
    target: { value: "Alex" },
  });
  fireEvent.change(screen.getByLabelText(/last name/i), {
    target: { value: "Example" },
  });
  fireEvent.change(screen.getByLabelText(/email address/i), {
    target: { value: "alex@example.org" },
  });
  fireEvent.change(screen.getByLabelText(/organization/i), {
    target: { value: "Example Food Bank" },
  });
  // The aside chips set the inquiry type through the same rules as the
  // dropdown, without driving a MUI Select popup.
  fireEvent.click(screen.getByRole("button", { name: "General Question" }));
  fireEvent.change(screen.getByLabelText(/^message/i), {
    target: { value: message },
  });
};

describe("/contact spam signals", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    axios.post.mockResolvedValue({ status: 201, data: { success: true } });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("says who the form is for, without claiming anything unverified", () => {
    render(<ContactPage />);
    expect(
      screen.getByText(
        /Opportunity Hack is 100% volunteer-run\. We welcome nonprofits, judges, mentors and sponsors, and we do not respond to vendor or sales solicitations\./,
      ),
    ).toBeInTheDocument();
  });

  it("keeps the decoy field offscreen, unlabeled and out of the tab order", () => {
    render(<ContactPage />);
    const field = decoy();
    expect(field).toBeInTheDocument();
    // Not type="hidden" and not display:none: scripts skip both.
    expect(field).toHaveAttribute("type", "text");
    expect(field.tabIndex).toBe(-1);
    expect(field).toHaveAttribute("autocomplete", "off");
    expect(field).toHaveAttribute("data-lpignore", "true");
    expect(field).toHaveAttribute("data-1p-ignore", "true");
    expect(field.labels).toHaveLength(0);

    const wrapper = field.parentElement;
    expect(wrapper).toHaveAttribute("aria-hidden", "true");
    expect(wrapper.style.position).toBe("absolute");
    expect(wrapper.style.left).toBe("-9999px");
    expect(wrapper.style.display).not.toBe("none");
  });

  it("sends the signals alongside the existing fields", async () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(1_000_000);
    render(<ContactPage />);
    fillValidForm();
    now.mockReturnValue(1_042_500);
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [url, payload] = axios.post.mock.calls[0];
    expect(url).toMatch(/\/api\/contact$/);
    expect(payload).toMatchObject({
      firstName: "Alex",
      lastName: "Example",
      email: "alex@example.org",
      organization: "Example Food Bank",
      inquiryType: "general",
      message: "We run a food bank and would love to take part.",
      receiveUpdates: false,
      recaptchaToken: "mock-recaptcha-token",
      ohx_ref_2: "",
      formElapsedMs: 42500,
    });
    expect(Number.isInteger(payload.formElapsedMs)).toBe(true);
    expect(
      await screen.findByText(/thank you for reaching out/i),
    ).toBeInTheDocument();
  });

  it("still submits a filled decoy and shows normal success on a quarantined 201", async () => {
    // The backend answers a quarantined submission with a normal 201.
    // Even if the body said so, this page must not: a visible difference
    // is a free lesson in what to change next time.
    axios.post.mockResolvedValue({
      status: 201,
      data: { success: true, status: "spam" },
    });
    render(<ContactPage />);
    fillValidForm("We would like to bid on cleaning your office space.");
    fireEvent.change(decoy(), { target: { value: "https://example.invalid" } });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    expect(axios.post.mock.calls[0][1].ohx_ref_2).toBe(
      "https://example.invalid",
    );
    expect(
      await screen.findByText(/thank you for reaching out/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(/spam/i)).not.toBeInTheDocument();
  });

  it("still blocks a too-short message with the form's own validation", async () => {
    render(<ContactPage />);
    fillValidForm("short");
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));

    expect(
      await screen.findByText(/message is too short/i),
    ).toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();
  });
});
