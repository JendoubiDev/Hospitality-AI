import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { RequirePhone, isLikelyDesktop } from "../PhoneHandoff";

const tt = ((k: string) => k) as Parameters<typeof RequirePhone>[0]["tt"];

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

describe("RequirePhone component", () => {
  beforeEach(() => {
    Object.defineProperty(window, "location", {
      value: { href: "https://staging.bedly.io/stay/abc/check-in?token=t" },
      writable: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders children on phone (narrow + coarse pointer)", async () => {
    vi.stubGlobal("matchMedia", () => mql(false));
    render(
      <RequirePhone tt={tt}>
        <div>wizard content</div>
      </RequirePhone>,
    );
    expect(await screen.findByText("wizard content")).toBeInTheDocument();
  });

  it("blocks on desktop and hides the children, showing the QR title", async () => {
    vi.stubGlobal("matchMedia", (q: string) => mql([WIDE, FINE].includes(q)));
    render(
      <RequirePhone tt={tt}>
        <div>wizard content</div>
      </RequirePhone>,
    );
    expect(await screen.findByText("wizard.phone.required.title")).toBeInTheDocument();
    expect(screen.queryByText("wizard content")).not.toBeInTheDocument();
  });
});
