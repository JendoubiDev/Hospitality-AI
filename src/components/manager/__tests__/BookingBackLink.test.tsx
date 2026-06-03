import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BookingBackLink } from "../BookingBackLink";

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string) => (k === "bookingDetail.backToBookings" ? "Prenotazioni" : k),
    locale: "it",
    setLocale: () => {},
  }),
}));

describe("BookingBackLink", () => {
  it("renders a localised label inside a link to /manager/bookings", () => {
    render(<BookingBackLink />);
    const link = screen.getByRole("link", { name: /prenotazioni/i });
    expect(link).toHaveAttribute("href", "/manager/bookings");
  });

  it("renders a chevron-left icon for affordance", () => {
    const { container } = render(<BookingBackLink />);
    expect(container.querySelector("svg")).not.toBeNull();
  });
});
