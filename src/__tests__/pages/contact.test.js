/**
 * /contact sign-in gate and spam signals.
 *
 * Sending needs a login (the backend answers 401 without one), but only the
 * form area is gated: the page itself stays public and server-rendered.
 *
 * The spam contract these tests hold: the browser only reports signals
 * (ohx_ref_2, formElapsedMs) and never judges them. A filled decoy field
 * still submits, a quarantined 201 still shows the normal success, and
 * the only thing that blocks a sender here is the form's own validation.
 * Scoring and quarantine live on the backend, where a wrong call can be
 * rescued from the admin list.
 */
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import axios from "axios";

// Stable objects on purpose: a fresh `user` or `query` per render would
// re-run the page's effects forever.
const mockRedirectToLoginPage = jest.fn();
let mockAuth;
jest.mock("@propelauth/react", () => ({
  useAuthInfo: () => mockAuth,
  useRedirectFunctions: () => ({
    redirectToLoginPage: mockRedirectToLoginPage,
  }),
}));
let mockRouter;
jest.mock("next/router", () => ({ useRouter: () => mockRouter }));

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

import { trackEvent } from "../../lib/ga";
import ContactPage from "../../pages/contact/index";

const LOADING = { loading: true, isLoggedIn: undefined, user: undefined };
const LOGGED_OUT = { loading: false, isLoggedIn: false, user: null };
const signedInAs = (user = {}) => ({
  loading: false,
  isLoggedIn: true,
  accessToken: "test-token",
  user: {
    userId: "propel-uuid-1",
    firstName: "Sam",
    lastName: "Signedin",
    email: "sam@example.com",
    ...user,
  },
});

const visit = (search = "") => {
  window.history.replaceState({}, "", `/contact${search}`);
  mockRouter = { query: Object.fromEntries(new URLSearchParams(search)) };
};

beforeEach(() => {
  jest.clearAllMocks();
  window.sessionStorage.clear();
  visit();
  mockAuth = signedInAs();
  axios.post.mockResolvedValue({ status: 201, data: { success: true } });
});

const signInButton = () =>
  screen.queryByRole("button", { name: /sign in to continue/i });
const sendButton = () =>
  screen.queryByRole("button", { name: /send message/i });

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

describe("/contact sign-in gate", () => {
  it("shows a sign-in card and no form to a signed-out visitor", () => {
    mockAuth = LOGGED_OUT;
    render(<ContactPage />);
    expect(signInButton()).toBeInTheDocument();
    expect(sendButton()).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^message/i)).not.toBeInTheDocument();
    expect(decoy()).not.toBeInTheDocument();
    // The page around the form stays public.
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Quick links")).toBeInTheDocument();
  });

  it("comes back to the same URL, query string included", () => {
    visit("?type=claim_reward&hearts=12");
    mockAuth = LOGGED_OUT;
    render(<ContactPage />);
    fireEvent.click(signInButton());
    expect(mockRedirectToLoginPage).toHaveBeenCalledTimes(1);
    expect(mockRedirectToLoginPage).toHaveBeenCalledWith({
      postLoginRedirectUrl: `${window.location.origin}/contact?type=claim_reward&hearts=12`,
    });
    expect(trackEvent).toHaveBeenCalledWith({
      action: "contact_sign_in_click",
      params: { event_label: "gate", page: "contact" },
    });
  });

  it("shows neither the card nor the form while sign-in is still loading", () => {
    mockAuth = LOADING;
    const { rerender } = render(<ContactPage />);
    expect(signInButton()).not.toBeInTheDocument();
    expect(sendButton()).not.toBeInTheDocument();

    mockAuth = signedInAs();
    rerender(<ContactPage />);
    expect(signInButton()).not.toBeInTheDocument();
    expect(sendButton()).toBeInTheDocument();
  });

  it("prefills name and email from the login and never clobbers typing", () => {
    const { rerender } = render(<ContactPage />);
    expect(screen.getByLabelText(/first name/i)).toHaveValue("Sam");
    expect(screen.getByLabelText(/last name/i)).toHaveValue("Signedin");
    expect(screen.getByLabelText(/email address/i)).toHaveValue(
      "sam@example.com",
    );

    // Prefilled, not locked: replies can go to a work address, and an
    // emptied field stays empty.
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "sam@work.example.org" },
    });
    fireEvent.change(screen.getByLabelText(/last name/i), {
      target: { value: "" },
    });
    // A token refresh hands the page a new `user` object for the same person.
    mockAuth = signedInAs();
    rerender(<ContactPage />);
    expect(screen.getByLabelText(/email address/i)).toHaveValue(
      "sam@work.example.org",
    );
    expect(screen.getByLabelText(/last name/i)).toHaveValue("");
  });

  it("keeps the ?type=claim_reward prefill once signed in", () => {
    visit("?type=claim_reward&hearts=12");
    render(<ContactPage />);
    expect(screen.getByLabelText(/^message/i).value).toMatch(
      /I have earned 12 hearts/,
    );
    expect(screen.getByLabelText(/first name/i)).toHaveValue("Sam");
  });

  it("asks for a new sign-in on a 401 and keeps what was typed", async () => {
    axios.post.mockRejectedValue(
      Object.assign(new Error("Request failed with status code 401"), {
        response: { status: 401 },
      }),
    );
    const { unmount } = render(<ContactPage />);
    fillValidForm();
    fireEvent.click(sendButton());

    const again = await screen.findByRole("button", { name: /sign in again/i });
    expect(screen.getByRole("alert")).toHaveTextContent(
      /sign-in ended before this was sent/i,
    );
    expect(
      screen.queryByText(/thank you for reaching out/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/please try again later/i),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^message/i)).toHaveValue(
      "We run a food bank and would love to take part.",
    );

    // Signing in leaves the page, so the message has to survive the trip.
    fireEvent.click(again);
    expect(mockRedirectToLoginPage).toHaveBeenCalledTimes(1);
    unmount();
    render(<ContactPage />);
    expect(screen.getByLabelText(/^message/i)).toHaveValue(
      "We run a food bank and would love to take part.",
    );
    expect(screen.getByLabelText(/first name/i)).toHaveValue("Alex");
    expect(screen.getByLabelText(/email address/i)).toHaveValue(
      "alex@example.org",
    );
    // Restored once, then gone from the browser.
    expect(window.sessionStorage).toHaveLength(0);
  });

  it("still shows the generic error, not a sign-in prompt, on a 500", async () => {
    axios.post.mockRejectedValue(
      Object.assign(new Error("boom"), { response: { status: 500 } }),
    );
    render(<ContactPage />);
    fillValidForm();
    fireEvent.click(sendButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /please try again later/i,
    );
    expect(
      screen.queryByRole("button", { name: /sign in/i }),
    ).not.toBeInTheDocument();
  });
});

describe("/contact spam signals", () => {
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
