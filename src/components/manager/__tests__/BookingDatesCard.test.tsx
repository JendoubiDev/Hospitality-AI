import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BookingDatesCard } from "../BookingDatesCard";

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string) => {
      const m: Record<string, string> = {
        "bookingDetail.checkIn": "Check-in",
        "bookingDetail.checkOut": "Check-out",
      };
      return m[k] ?? k;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

describe("BookingDatesCard", () => {
  const props = {
    checkInDate: "2026-06-04",
    checkInTime: "15:00",
    checkOutDate: "2026-06-05",
    checkOutTime: "11:00",
    metaLine: "Tripla · 1 notte · 3 adulti + 1 minore · Diretto",
  };

  it("renders both date headers and times", () => {
    render(<BookingDatesCard {...props} />);
    expect(screen.getByText("Check-in")).toBeInTheDocument();
    expect(screen.getByText("Check-out")).toBeInTheDocument();
    expect(screen.getByText(/15:00/)).toBeInTheDocument();
    expect(screen.getByText(/11:00/)).toBeInTheDocument();
  });

  it("renders the meta line below the divider", () => {
    render(<BookingDatesCard {...props} />);
    expect(screen.getByText("Tripla · 1 notte · 3 adulti + 1 minore · Diretto")).toBeInTheDocument();
  });

  it("formats the dates in the active locale (Italian)", () => {
    render(<BookingDatesCard {...props} />);
    expect(screen.getAllByText(/giu/i).length).toBeGreaterThan(0);
  });
});
