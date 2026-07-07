/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from "vitest";
import { beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AddRoomGuard } from "../AddRoomGuard";

beforeEach(() => {
  global.fetch = vi.fn(async () => ({ ok: true, json: async () => ({ monthly: 43, nextUnitMonthly: 51, currency: "eur" }) })) as any;
});

describe("<AddRoomGuard>", () => {
  it("legacy: calls onProceed immediately, no dialog", async () => {
    const onProceed = vi.fn();
    render(<AddRoomGuard billingModel="legacy" onProceed={onProceed}>{(go) => <button onClick={go}>Add</button>}</AddRoomGuard>);
    fireEvent.click(screen.getByText("Add"));
    await waitFor(() => expect(onProceed).toHaveBeenCalledTimes(1));
  });
  it("per_unit: shows the cost dialog, proceeds only on confirm", async () => {
    const onProceed = vi.fn();
    render(<AddRoomGuard billingModel="per_unit" onProceed={onProceed}>{(go) => <button onClick={go}>Add</button>}</AddRoomGuard>);
    fireEvent.click(screen.getByText("Add"));
    await screen.findByText(/51/);
    expect(onProceed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /confirm/i }));
    await waitFor(() => expect(onProceed).toHaveBeenCalledTimes(1));
  });
});
