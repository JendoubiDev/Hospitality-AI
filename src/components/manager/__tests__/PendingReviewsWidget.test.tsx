import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { PendingReviewsWidget } from "../PendingReviewsWidget";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string, vars?: Record<string, string | number>) => {
      const m: Record<string, string> = {
        "home.pendingReviews.title": "Verifiche da revisionare",
        "home.pendingReviews.itemHintFuture": "Check-in fra {n} giorni",
        "home.pendingReviews.itemHintToday": "Check-in oggi",
        "home.pendingReviews.itemHintPast": "Check-in {n} giorni fa",
        "home.pendingReviews.faceScore": "Face {n}%",
        "home.pendingReviews.livenessReview": "Liveness da rivedere",
        "home.pendingReviews.truncatedHint": "Vengono mostrati i 10 più urgenti.",
      };
      let s = m[k] ?? k;
      if (vars) for (const [k2, v] of Object.entries(vars)) s = s.replace(`{${k2}}`, String(v));
      return s;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

beforeEach(() => {
  pushMock.mockReset();
  fetchMock.mockReset();
});

describe("PendingReviewsWidget", () => {
  it("renders nothing while loading", () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const { container } = render(<PendingReviewsWidget />);
    expect(container.firstChild).toBeNull();
  });

  it("renders nothing when items is empty", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    });
    const { container } = render(<PendingReviewsWidget />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(container.firstChild).toBeNull();
  });

  it("renders one row per item with guest name and property", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        items: [
          {
            bookingId: "b-1",
            bookingRef: "CG-X3F9",
            guestId: "g-1",
            guestName: "Giuseppe Galati",
            propertyName: "Casa Galati",
            checkIn: "2026-06-07",
            daysUntilCheckIn: 3,
            faceMatchScore: 0.68,
            livenessVerdict: "review",
            aiVerificationStatus: "manual_review",
            isMinor: false,
          },
        ],
      }),
    });
    render(<PendingReviewsWidget />);
    expect(await screen.findByText("Giuseppe Galati")).toBeInTheDocument();
    expect(screen.getByText(/Casa Galati/)).toBeInTheDocument();
    expect(screen.getByText("Check-in fra 3 giorni · Face 68%")).toBeInTheDocument();
  });

  it("navigates to booking detail on row click", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        items: [
          {
            bookingId: "b-1",
            bookingRef: "CG-X3F9",
            guestId: "g-1",
            guestName: "Giuseppe Galati",
            propertyName: "Casa Galati",
            checkIn: "2026-06-07",
            daysUntilCheckIn: 3,
            faceMatchScore: 0.68,
            livenessVerdict: "review",
            aiVerificationStatus: "manual_review",
            isMinor: false,
          },
        ],
      }),
    });
    render(<PendingReviewsWidget />);
    const row = await screen.findByRole("button", { name: /Giuseppe Galati/i });
    fireEvent.click(row);
    expect(pushMock).toHaveBeenCalledWith("/manager/bookings/b-1");
  });

  it("shows the truncated hint when items.length === 10", async () => {
    const items = Array.from({ length: 10 }).map((_, i) => ({
      bookingId: `b-${i}`,
      bookingRef: `CG-${i}`,
      guestId: `g-${i}`,
      guestName: `Guest ${i}`,
      propertyName: "Casa Galati",
      checkIn: "2026-06-07",
      daysUntilCheckIn: 1,
      faceMatchScore: 0.5,
      livenessVerdict: null,
      aiVerificationStatus: "manual_review",
      isMinor: false,
    }));
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ items }) });
    render(<PendingReviewsWidget />);
    expect(await screen.findByText(/10 più urgenti/)).toBeInTheDocument();
  });
});
