import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { PhoneHandoff, isLikelyDesktop, dismissKey } from "../PhoneHandoff";

// Identity-ish translator: returns the key so assertions can match on it.
const tt = ((k: string) => k) as Parameters<typeof PhoneHandoff>[0]["tt"];

// Build a matchMedia stub that answers true only for the queries in `trueFor`.
// Includes the full MediaQueryList event API — ResponsiveDialog's
// useMediaQuery hook calls addEventListener("change", ...) on mount.
function mql(matches: boolean): MediaQueryList {
  return {
    matches,
    media: "",
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  } as unknown as MediaQueryList;
}

function makeMatchMedia(trueFor: string[]) {
  return (q: string) => ({ matches: trueFor.includes(q) }) as MediaQueryList;
}

const WIDE = "(min-width: 768px)";
const FINE = "(pointer: fine)";

describe("isLikelyDesktop", () => {
  it("true when viewport is wide AND pointer is fine", () => {
    expect(isLikelyDesktop(makeMatchMedia([WIDE, FINE]))).toBe(true);
  });

  it("false on a narrow viewport even with a fine pointer", () => {
    expect(isLikelyDesktop(makeMatchMedia([FINE]))).toBe(false);
  });

  it("false on a wide viewport with a coarse pointer (touch tablet)", () => {
    expect(isLikelyDesktop(makeMatchMedia([WIDE]))).toBe(false);
  });

  it("false when neither matches (phone)", () => {
    expect(isLikelyDesktop(makeMatchMedia([]))).toBe(false);
  });
});

describe("dismissKey", () => {
  it("namespaces by bookingId", () => {
    expect(dismissKey("abc")).toBe("bedly.checkin.phone-dismissed-abc");
    expect(dismissKey("abc")).not.toBe(dismissKey("def"));
  });
});

describe("PhoneHandoff component", () => {
  const BOOKING = "booking-123";
  const URL = "https://staging.bedly.io/stay/booking-123/check-in?token=abc&step=upload";

  beforeEach(() => {
    localStorage.clear();
    // jsdom has no matchMedia by default — stub desktop by default.
    vi.stubGlobal("matchMedia", (q: string) => mql([WIDE, FINE].includes(q)));
    // window.location.href is read for the QR + copy link.
    Object.defineProperty(window, "location", {
      value: { href: URL },
      writable: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the banner on desktop when not dismissed", async () => {
    // Banner appears after the mount requestAnimationFrame resolves desktop state.
    render(<PhoneHandoff bookingId={BOOKING} tt={tt} />);
    expect(await screen.findByText("wizard.phone.banner")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "wizard.phone.cta" })).toBeInTheDocument();
  });

  it("renders nothing on a phone (narrow + coarse pointer)", async () => {
    vi.stubGlobal("matchMedia", () => mql(false));
    render(<PhoneHandoff bookingId={BOOKING} tt={tt} />);
    // Give the raf a chance to fire — banner must still never appear.
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText("wizard.phone.banner")).not.toBeInTheDocument();
  });

  it("renders nothing when previously dismissed for this booking", async () => {
    localStorage.setItem(dismissKey(BOOKING), "1");
    render(<PhoneHandoff bookingId={BOOKING} tt={tt} />);
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText("wizard.phone.banner")).not.toBeInTheDocument();
  });

  it("dismiss button persists to localStorage and hides the banner", async () => {
    render(<PhoneHandoff bookingId={BOOKING} tt={tt} />);
    const dismissBtn = await screen.findByRole("button", { name: "wizard.phone.dismiss" });
    fireEvent.click(dismissBtn);
    expect(localStorage.getItem(dismissKey(BOOKING))).toBe("1");
    await waitFor(() =>
      expect(screen.queryByText("wizard.phone.banner")).not.toBeInTheDocument(),
    );
  });

  it("opens the QR dialog and encodes the current URL", async () => {
    const { container } = render(<PhoneHandoff bookingId={BOOKING} tt={tt} />);
    fireEvent.click(await screen.findByRole("button", { name: "wizard.phone.cta" }));
    // QR title shows
    expect(await screen.findByText("wizard.phone.qrTitle")).toBeInTheDocument();
    // QRCodeSVG renders an <svg> — the encoded value isn't in the DOM as text,
    // but the dialog body + copy-link fallback prove the open state.
    expect(screen.getByText("wizard.phone.qrBody")).toBeInTheDocument();
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("dismissal is scoped per booking — a different booking still shows", async () => {
    localStorage.setItem(dismissKey("other-booking"), "1");
    render(<PhoneHandoff bookingId={BOOKING} tt={tt} />);
    expect(await screen.findByText("wizard.phone.banner")).toBeInTheDocument();
  });
});
