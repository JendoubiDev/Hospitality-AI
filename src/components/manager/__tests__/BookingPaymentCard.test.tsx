import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BookingPaymentCard } from "../BookingPaymentCard";

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string, vars?: Record<string, string | number>) => {
      const m: Record<string, string> = {
        "bookingDetail.toPay": "Da incassare",
        "bookingDetail.fullyPaid": "Pagamento completo",
        "bookingDetail.paidOf": "€{paid} pagati di €{total}",
        "bookingDetail.refundedOn": "−€{amount} rimborsato il {date}",
        "bookingDetail.refunded": "€{amount} rimborsati",
        "bookingDetail.total": "Totale",
      };
      let s = m[k] ?? k;
      if (vars) for (const [k2, v] of Object.entries(vars)) s = s.replace(`{${k2}}`, String(v));
      return s;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

describe("BookingPaymentCard", () => {
  it("renders the unpaid variant when paid=0", () => {
    render(<BookingPaymentCard total={110} paid={0} refunded={0} />);
    expect(screen.getByText("€110")).toBeInTheDocument();
    expect(screen.getByText("Da incassare")).toBeInTheDocument();
  });

  it("renders the partial variant when 0 < paid < total", () => {
    render(<BookingPaymentCard total={200} paid={50} refunded={0} />);
    expect(screen.getByText("€200")).toBeInTheDocument();
    expect(screen.getByText(/€50 pagati di €200/)).toBeInTheDocument();
  });

  it("renders the paid variant when paid >= total", () => {
    render(<BookingPaymentCard total={150} paid={150} refunded={0} />);
    expect(screen.getByText("€150")).toBeInTheDocument();
    expect(screen.getByText("Pagamento completo")).toBeInTheDocument();
  });

  it("renders the refunded variant when refunded > 0", () => {
    render(<BookingPaymentCard total={180} paid={180} refunded={180} refundedAt="2026-06-02" />);
    expect(screen.getByText(/−€180 rimborsato il/)).toBeInTheDocument();
  });

  it("clamps negative refunded to 0 (defensive)", () => {
    render(<BookingPaymentCard total={100} paid={100} refunded={-50} />);
    expect(screen.queryByText(/rimborsato/)).toBeNull();
  });
});
