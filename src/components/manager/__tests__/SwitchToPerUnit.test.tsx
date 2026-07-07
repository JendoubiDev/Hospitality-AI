/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SwitchToPerUnit } from "../SwitchToPerUnit";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  global.fetch = vi.fn(async (url: any) =>
    String(url).includes("migrate")
      ? { ok: true, json: async () => ({ ok: true, monthly: 43 }) }
      : { ok: true, json: async () => ({ monthly: 43, currency: "eur" }) }
  ) as any;
});

describe("<SwitchToPerUnit>", () => {
  it("renders nothing unless legacy + flag on", () => {
    const { container } = render(<SwitchToPerUnit newBillingEnabled={false} billingModel="legacy" currentLabel="Business" />);
    expect(container).toBeEmptyDOMElement();
    const { container: c2 } = render(<SwitchToPerUnit newBillingEnabled billingModel="per_unit" currentLabel="Pro" />);
    expect(c2).toBeEmptyDOMElement();
  });
  it("shows the new-price comparison and migrates on confirm", async () => {
    render(<SwitchToPerUnit newBillingEnabled billingModel="legacy" currentLabel="Business" />);
    await screen.findByText(/43/);
    fireEvent.click(screen.getByRole("button", { name: /switch|passa|confirm|new pricing/i }));
    await waitFor(() => expect((global.fetch as any).mock.calls.some((c: any[]) => String(c[0]).includes("migrate"))).toBe(true));
  });
});
