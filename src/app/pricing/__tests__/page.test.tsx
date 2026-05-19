import { describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import React from "react";

// Mock next/navigation hooks used by MarketingNav / MarketingFooter so they
// don't blow up when rendered outside a Next.js router context.
vi.mock("next/navigation", () => ({
  usePathname: () => "/pricing",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

// useSession touches storage / fetch — return a stable "logged out" state.
// Match the full hook signature so destructured `signOut` doesn't throw if
// anything migrates this to a render-and-interact test.
vi.mock("@/lib/hooks/useSession", () => ({
  useSession: () => ({ user: null, loading: false, signOut: vi.fn() }),
}));

import { PricingContent } from "@/components/marketing/PricingContent";

describe("/pricing — <main> landmark (WCAG 2.4.1 Bypass Blocks)", () => {
  it("renders exactly one <main> landmark", () => {
    const html = renderToString(<PricingContent locale="en" />);
    const mainCount = (html.match(/<main\b/g) || []).length;
    expect(mainCount).toBe(1);
  });
});
