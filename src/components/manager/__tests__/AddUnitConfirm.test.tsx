import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AddUnitConfirm } from "../AddUnitConfirm";

describe("<AddUnitConfirm>", () => {
  it("shows the current → next price and confirms", () => {
    const onConfirm = vi.fn();
    render(
      <AddUnitConfirm open currentMonthly={43} nextMonthly={51} currency="EUR"
        onConfirm={onConfirm} onCancel={() => {}} />,
    );
    expect(screen.getByText(/43/)).toBeInTheDocument();
    expect(screen.getByText(/51/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /confirm/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("renders nothing when closed", () => {
    const { container } = render(
      <AddUnitConfirm open={false} currentMonthly={43} nextMonthly={51} currency="EUR"
        onConfirm={() => {}} onCancel={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
