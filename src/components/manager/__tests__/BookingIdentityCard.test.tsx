import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BookingIdentityCard } from "../BookingIdentityCard";

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string, vars?: Record<string, string | number>) => {
      const m: Record<string, string> = {
        "bookingDetail.returningGuestNth": "{n}ª visita",
        "bookingDetail.verifiedEmail": "Email verificata",
        "bookingDetail.verifiedPhone": "Telefono verificato",
      };
      let s = m[k] ?? k;
      if (vars) for (const [k2, v] of Object.entries(vars)) s = s.replace(`{${k2}}`, String(v));
      return s;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

describe("BookingIdentityCard", () => {
  const baseGuest = {
    name: "Giuseppe Galati",
    email: "giuseppe@example.com",
    phone: "+39 123 4567890",
    email_verified: true,
    phone_verified: false,
    visits_count: 3,
  };

  it("renders the avatar initials, name, email and phone", () => {
    render(<BookingIdentityCard guest={baseGuest} />);
    expect(screen.getByText("Giuseppe Galati")).toBeInTheDocument();
    expect(screen.getByText("giuseppe@example.com")).toBeInTheDocument();
    expect(screen.getByText("+39 123 4567890")).toBeInTheDocument();
    expect(screen.getByText("GG")).toBeInTheDocument();
  });

  it("shows a check mark on verified email but not on unverified phone", () => {
    render(<BookingIdentityCard guest={baseGuest} />);
    expect(screen.getByLabelText("Email verificata")).toBeInTheDocument();
    expect(screen.queryByLabelText("Telefono verificato")).toBeNull();
  });

  it("shows '3ª visita' pill when visits_count > 1", () => {
    render(<BookingIdentityCard guest={baseGuest} />);
    expect(screen.getByText("3ª visita")).toBeInTheDocument();
  });

  it("hides the returning pill when visits_count = 1", () => {
    render(<BookingIdentityCard guest={{ ...baseGuest, visits_count: 1 }} />);
    expect(screen.queryByText(/visita/)).toBeNull();
  });

  it("handles single-word names by taking the first letter only", () => {
    render(<BookingIdentityCard guest={{ ...baseGuest, name: "Madonna" }} />);
    expect(screen.getByText("M")).toBeInTheDocument();
  });
});
