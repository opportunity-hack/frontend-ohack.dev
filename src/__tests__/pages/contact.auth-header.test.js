/**
 * The backend answers 401 to a contact message with no login, so the token
 * has to be on the request. The page never sets it: the app-wide AxiosWrapper
 * does. This runs the real page, the real wrapper and the real axios against
 * a fake transport, because contact.test.js mocks axios and would not notice.
 */
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import axios from "axios";

const mockAuth = {
  loading: false,
  isLoggedIn: true,
  user: {
    userId: "propel-uuid-1",
    firstName: "Sam",
    lastName: "Signedin",
    email: "sam@example.com",
  },
  tokens: { getAccessToken: jest.fn() },
};
jest.mock("@propelauth/react", () => ({
  useAuthInfo: () => mockAuth,
  useRedirectFunctions: () => ({ redirectToLoginPage: jest.fn() }),
}));
const mockRouter = { query: {} };
jest.mock("next/router", () => ({ useRouter: () => mockRouter }));
jest.mock("react-google-recaptcha-v3", () => ({
  useGoogleReCaptcha: () => ({
    executeRecaptcha: jest.fn().mockResolvedValue("mock-recaptcha-token"),
  }),
  GoogleReCaptchaProvider: ({ children }) => <>{children}</>,
}));
jest.mock("../../lib/ga", () => ({
  trackEvent: jest.fn(),
  initFacebookPixel: jest.fn(),
}));

import AxiosWrapper from "../../components/axios-wrapper";
import ContactPage from "../../pages/contact/index";

const originalAdapter = axios.defaults.adapter;
afterEach(() => {
  axios.defaults.adapter = originalAdapter;
});

const send = () => {
  render(
    <AxiosWrapper>
      <ContactPage />
    </AxiosWrapper>,
  );
  fireEvent.click(screen.getByRole("button", { name: "General Question" }));
  fireEvent.change(screen.getByLabelText(/^message/i), {
    target: { value: "We run a food bank and would love to take part." },
  });
  fireEvent.click(screen.getByRole("button", { name: /send message/i }));
};

it("sends the signed-in sender's token with the message", async () => {
  mockAuth.tokens.getAccessToken.mockResolvedValue("fresh-token");
  const adapter = jest.fn(async (config) => ({
    status: 201,
    statusText: "Created",
    headers: {},
    config,
    data: { success: true },
  }));
  axios.defaults.adapter = adapter;
  send();
  expect(
    await screen.findByText(/thank you for reaching out/i),
  ).toBeInTheDocument();
  expect(adapter).toHaveBeenCalledTimes(1);
  const [config] = adapter.mock.calls[0];
  expect(config.url).toMatch(/\/api\/contact$/);
  expect(config.headers.get("Authorization")).toBe("Bearer fresh-token");
});

it("retries once on a 401, then asks for a new sign-in", async () => {
  mockAuth.tokens.getAccessToken.mockResolvedValue("dead-token");
  const adapter = jest.fn(async (config) => {
    throw new axios.AxiosError(
      "Unauthorized",
      "ERR_BAD_REQUEST",
      config,
      null,
      {
        status: 401,
        headers: {},
        config,
        data: {},
      },
    );
  });
  axios.defaults.adapter = adapter;
  jest.spyOn(console, "error").mockImplementation(() => {});
  send();
  expect(
    await screen.findByRole("button", { name: /sign in again/i }),
  ).toBeInTheDocument();
  await waitFor(() => expect(adapter).toHaveBeenCalledTimes(2));
  expect(
    screen.queryByText(/thank you for reaching out/i),
  ).not.toBeInTheDocument();
});
