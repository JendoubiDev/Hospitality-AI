import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeAll } from "vitest";
import { DayView } from "../DayView";

// jsdom doesn't implement window.matchMedia — stub it so any DS child mounts cleanly.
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

describe("DayView", () => {
  // Shapes match the real Booking/Room types in src/app/manager/calendar/page.tsx
  const rooms = [
    { id: "r1", name: "Camera Rosa", emoji: "🌹", photos: [], price: 90 },
    { id: "r2", name: "Camera Blu", emoji: "🔵", photos: [], price: 80 },
  ];
  // day1 = today (so the default-selected day is day1), day2 = tomorrow.
  const day1 = new Date();
  day1.setHours(0, 0, 0, 0);
  const day2 = new Date(day1);
  day2.setDate(day2.getDate() + 1);
  const days = [day1, day2];

  const iso = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${dd}`;
  };
  const day3 = new Date(day2);
  day3.setDate(day3.getDate() + 1);

  // Booking occupies room A (r1) across day1 only (half-open [day1, day2)).
  const bookingDay1 = [
    {
      id: "b1",
      room_id: "r1",
      check_in: iso(day1),
      check_out: iso(day2),
      status: "confirmed",
      guests: { name: "Mario Rossi" },
    },
  ];

  // Booking occupies room A (r1) across day2 only (half-open [day2, day3)).
  const bookingDay2 = [
    {
      id: "b2",
      room_id: "r1",
      check_in: iso(day2),
      check_out: iso(day3),
      status: "confirmed",
      guests: { name: "Anna Bianchi" },
    },
  ];

  it("shows the booked room's guest name and the free room's Free label for the selected (default) day", () => {
    render(
      <DayView
        days={days}
        rooms={rooms}
        bookings={bookingDay1}
        onOpenBooking={() => {}}
        locale="en"
      />
    );
    // Room A occupied on day1 (the default selected day) → guest name.
    expect(screen.getByText("Mario Rossi")).toBeInTheDocument();
    // Room B has no booking on day1 → "Free".
    expect(screen.getAllByText("Free").length).toBeGreaterThan(0);
  });

  it("changes the selected day when a different day chip is tapped", () => {
    render(
      <DayView
        days={days}
        rooms={rooms}
        bookings={bookingDay2}
        onOpenBooking={() => {}}
        locale="en"
      />
    );
    // Default selected = day1 → booking (only on day2) not visible yet.
    expect(screen.queryByText("Anna Bianchi")).not.toBeInTheDocument();
    // Tap the day2 chip (label includes day-of-month number).
    fireEvent.click(screen.getByRole("tab", { name: new RegExp(String(day2.getDate())) }));
    // Now day2 is selected → the booking shows.
    expect(screen.getByText("Anna Bianchi")).toBeInTheDocument();
  });

  it("fires onOpenBooking with the booking when a booked room is tapped", () => {
    const onOpenBooking = vi.fn();
    render(
      <DayView
        days={days}
        rooms={rooms}
        bookings={bookingDay1}
        onOpenBooking={onOpenBooking}
        locale="en"
      />
    );
    fireEvent.click(screen.getByText("Mario Rossi"));
    expect(onOpenBooking).toHaveBeenCalledWith(bookingDay1[0]);
  });
});
