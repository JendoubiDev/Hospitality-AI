import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import PhoneVerifyInline from "../PhoneVerifyInline";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

const baseProps = {
  phone: "+39 333 1234567",
  email: "mario@example.com",
  locale: "en" as const,
  onVerified: vi.fn(),
  onUnavailable: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
});

afterAll(() => vi.unstubAllGlobals());

describe("PhoneVerifyInline", () => {
  it("short-circuits to onVerified for a returning verified guest", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (String(url).includes("/api/guests/check-verification")) {
        return jsonResponse({ phone_verified: true });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    render(<PhoneVerifyInline {...baseProps} />);
    await waitFor(() => expect(baseProps.onVerified).toHaveBeenCalled());
  });

  it("sends a code and verifies it", async () => {
    fetchMock.mockImplementation((url: string) => {
      const u = String(url);
      if (u.includes("check-verification")) return jsonResponse({ phone_verified: false });
      if (u.includes("/api/verify/phone/send")) return jsonResponse({ success: true });
      if (u.includes("/api/verify/phone/check")) return jsonResponse({ success: true });
      throw new Error(`unexpected fetch ${u}`);
    });
    render(<PhoneVerifyInline {...baseProps} />);
    const sendBtn = await screen.findByRole("button", { name: /send code/i });
    await act(async () => { fireEvent.click(sendBtn); });
    const input = await screen.findByLabelText(/6-digit verification code/i);
    fireEvent.change(input, { target: { value: "123456" } });
    const verifyBtn = await screen.findByRole("button", { name: /^verify$/i });
    await act(async () => { fireEvent.click(verifyBtn); });
    await waitFor(() => expect(baseProps.onVerified).toHaveBeenCalled());
  });

  it("calls onUnavailable when the send endpoint returns 503", async () => {
    fetchMock.mockImplementation((url: string) => {
      const u = String(url);
      if (u.includes("check-verification")) return jsonResponse({ phone_verified: false });
      if (u.includes("/api/verify/phone/send")) return jsonResponse({ error: "Phone verification unavailable" }, 503);
      throw new Error(`unexpected fetch ${u}`);
    });
    render(<PhoneVerifyInline {...baseProps} />);
    const sendBtn = await screen.findByRole("button", { name: /send code/i });
    await act(async () => { fireEvent.click(sendBtn); });
    await waitFor(() => expect(baseProps.onUnavailable).toHaveBeenCalled());
  });
});
