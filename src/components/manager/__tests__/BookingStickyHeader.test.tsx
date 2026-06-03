import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BookingStickyHeader } from "../BookingStickyHeader";

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string) => {
      const m: Record<string, string> = {
        "bookingDetail.booking": "Prenotazione",
        "bookingDetail.openOverflowAria": "Altre azioni",
      };
      return m[k] ?? k;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

vi.mock("@/components/manager/StatusBadge", () => ({
  default: ({ status }: { status: string }) => <span data-testid="status-badge">{status}</span>,
}));

vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children, asChild }: { children: React.ReactNode; asChild?: boolean }) =>
    asChild ? <>{children}</> : <div>{children}</div>,
  DropdownMenuContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuItem: ({
    children,
    onClick,
    className,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    className?: string;
  }) => (
    <div role="menuitem" onClick={onClick} className={className}>
      {children}
    </div>
  ),
}));

describe("BookingStickyHeader", () => {
  const base = {
    bookingRef: "CG-F4A2CBC7",
    status: "confirmed" as const,
    primaryAction: null,
    overflow: [] as Array<{ label: string; onClick: () => void; destructive?: boolean }>,
  };

  it("renders the booking label, ref and status badge in row 1", () => {
    render(<BookingStickyHeader {...base} />);
    expect(screen.getByText("Prenotazione")).toBeInTheDocument();
    expect(screen.getByText("#CG-F4A2CBC7")).toBeInTheDocument();
    expect(screen.getByTestId("status-badge")).toHaveTextContent("confirmed");
  });

  it("hides row 2 when there is no primary action and no overflow", () => {
    render(<BookingStickyHeader {...base} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders primary CTA full-width when provided", () => {
    const handler = vi.fn();
    render(
      <BookingStickyHeader
        {...base}
        primaryAction={{ label: "Check-in ospite", onClick: handler, disabled: false }}
      />,
    );
    const btn = screen.getByRole("button", { name: /check-in ospite/i });
    fireEvent.click(btn);
    expect(handler).toHaveBeenCalled();
  });

  it("renders overflow menu with provided items", async () => {
    const cancelHandler = vi.fn();
    render(
      <BookingStickyHeader
        {...base}
        overflow={[{ label: "Cancella", onClick: cancelHandler, destructive: true }]}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Altre azioni" });
    fireEvent.click(trigger);
    const item = await screen.findByText("Cancella");
    fireEvent.click(item);
    expect(cancelHandler).toHaveBeenCalled();
  });

  it("disables the primary CTA when disabled=true", () => {
    render(
      <BookingStickyHeader
        {...base}
        primaryAction={{ label: "Check-in ospite", onClick: vi.fn(), disabled: true }}
      />,
    );
    const btn = screen.getByRole("button", { name: /check-in ospite/i });
    expect(btn).toBeDisabled();
  });
});
