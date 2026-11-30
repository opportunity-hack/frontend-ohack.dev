/**
 * Tests for the nonprofit application form state field.
 *
 * Half of Opportunity Hack's effort goes to Arizona nonprofits, so the form
 * must ask for the US state the applicant lives in before it can submit.
 */

import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import Apply from "../../../pages/nonprofits/apply/index";

const theme = createTheme();

// Mock the reCAPTCHA hook. The page's default export wraps the form in
// ReCaptchaProvider, which renders the real GoogleReCaptchaProvider from
// this package, so the mock must also provide that named export or the
// provider tree fails to mount.
jest.mock("react-google-recaptcha-v3", () => ({
  useGoogleReCaptcha: () => ({
    executeRecaptcha: jest.fn().mockResolvedValue("mock-recaptcha-token"),
  }),
  GoogleReCaptchaProvider: ({ children }) => <>{children}</>,
}));

// Mock fetch
global.fetch = jest.fn();

const PROPS = {
  title: "Apply for Opportunity Hack",
  description: "Submit your nonprofit project.",
  openGraphData: [],
};

const renderPage = () =>
  render(
    <ThemeProvider theme={theme}>
      <Apply {...PROPS} />
    </ThemeProvider>
  );

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fillValidForm = async ({ state } = {}) => {
  fireEvent.change(screen.getByLabelText(/your name/i), {
    target: { value: "Ada Lovelace" },
  });
  fireEvent.change(screen.getByLabelText(/email address/i), {
    target: { value: "ada@example.org" },
  });
  fireEvent.change(screen.getByLabelText(/your project idea/i), {
    target: { value: "Build a scheduling tool for our volunteers." },
  });
  if (state) {
    fireEvent.mouseDown(screen.getByLabelText(/state you live in/i));
    fireEvent.click(await screen.findByRole("option", { name: state }));
  }
  // The form rejects submissions made less than 3 seconds after the first
  // keystroke as bot-like; wait it out with real timers.
  await sleep(3100);
};

const submitForm = () =>
  fireEvent.click(
    screen.getByRole("button", { name: /submit your project application/i })
  );

describe("Nonprofit application state field", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });
    // jsdom does not implement scrollTo; the page calls it on success.
    window.scrollTo = jest.fn();
  });

  it("offers every US state plus Outside the United States", async () => {
    renderPage();

    fireEvent.mouseDown(screen.getByLabelText(/state you live in/i));

    expect(
      await screen.findByRole("option", { name: "Arizona" })
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("option", { name: "Outside the United States" })
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("option", { name: "District of Columbia" })
    ).toBeInTheDocument();
  });

  it("requires a state before submitting", async () => {
    renderPage();
    await fillValidForm();

    submitForm();

    // The Select carries native `required`, so the browser blocks the
    // submit before the custom validation runs — same as the name, email,
    // and idea fields. Assert the block itself: nothing is sent and the
    // state input fails validity (the combobox is a div, so validity
    // lives on its hidden input).
    expect(global.fetch).not.toHaveBeenCalled();
    expect(document.querySelector('input[name="state"]').checkValidity()).toBe(
      false
    );
    expect(
      screen.getByRole("button", { name: /submit your project application/i })
    ).toBeInTheDocument();
  }, 15000);

  it("sends the selected state with the application", async () => {
    renderPage();
    await fillValidForm({ state: "Arizona" });

    submitForm();

    // Success swaps the form for the thank-you panel, so the submit
    // button disappears. (The page also carries a second "Thank You for
    // Applying!" heading outside the panel, so getByText would match
    // twice — assert on the form going away instead.)
    await waitFor(() =>
      expect(
        screen.queryByRole("button", {
          name: /submit your project application/i,
        })
      ).not.toBeInTheDocument()
    );
    expect(global.fetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.state).toBe("Arizona");
    expect(body.name).toBe("Ada Lovelace");
  }, 15000);
});
