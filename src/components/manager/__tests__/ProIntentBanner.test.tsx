/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ProIntentBanner } from "../ProIntentBanner";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  document.cookie = "bedly_plan_intent=pro; path=/";
});

describe("<ProIntentBanner>", () => {
  it("renders nothing when the flag is off", () => {
    const { container } = render(<ProIntentBanner newBillingEnabled={false} isFree />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when not on Free", () => {
    const { container } = render(<ProIntentBanner newBillingEnabled isFree={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing without the pro intent cookie", () => {
    document.cookie = "bedly_plan_intent=; path=/; max-age=0";
    const { container } = render(<ProIntentBanner newBillingEnabled isFree />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the nudge and starts the per-unit checkout on activate", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ url: "https://checkout" }) }));
    global.fetch = fetchMock as any;
    // jsdom navigation is a no-op; guard the assignment
    render(<ProIntentBanner newBillingEnabled isFree />);
    expect(await screen.findByText("You chose Bedly Pro")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /activate bedly pro/i }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some((c: any[]) => String(c[0]).includes("/api/stripe/subscribe"))).toBe(true),
    );
  });
});
