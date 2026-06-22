import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeAll } from "vitest";
import { ListPageToolbar } from "../ListPageToolbar";

// jsdom doesn't implement window.matchMedia — stub it so ResponsiveDialog mounts cleanly
beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

describe("ListPageToolbar", () => {
  it("renders search + action and fires search onChange", () => {
    const onChange = vi.fn();
    render(<ListPageToolbar search={{ value: "", onChange, placeholder: "Cerca" }} action={<button>New</button>} />);
    fireEvent.change(screen.getByPlaceholderText("Cerca"), { target: { value: "x" } });
    expect(onChange).toHaveBeenCalledWith("x");
    expect(screen.getByText("New")).toBeInTheDocument();
  });
  it("shows the mobile Filtri trigger with an active-count badge", () => {
    render(<ListPageToolbar filters={<div>F</div>} activeFilterCount={2} filtersLabel="Filtri" />);
    expect(screen.getAllByText("Filtri").length).toBeGreaterThan(0);
    expect(screen.getByText("2")).toBeInTheDocument();
  });
});
