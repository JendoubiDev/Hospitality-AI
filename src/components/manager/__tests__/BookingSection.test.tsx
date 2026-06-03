import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { BookingSection } from "../BookingSection";

describe("BookingSection", () => {
  it("renders the title as an h3 with the slot content below", () => {
    render(
      <BookingSection title="Contratto">
        <p>child content</p>
      </BookingSection>,
    );
    expect(screen.getByRole("heading", { level: 3, name: /contratto/i })).toBeInTheDocument();
    expect(screen.getByText("child content")).toBeInTheDocument();
  });

  it("renders an optional aside slot to the right of the title", () => {
    render(
      <BookingSection title="Check-in dati" aside={<span data-testid="counter">2/5</span>}>
        <div />
      </BookingSection>,
    );
    expect(screen.getByTestId("counter")).toBeInTheDocument();
  });

  it("uses section semantics with aria-labelledby", () => {
    render(
      <BookingSection title="Pagamento">
        <div />
      </BookingSection>,
    );
    const section = screen.getByRole("region", { name: /pagamento/i });
    expect(section).toBeInTheDocument();
  });
});
