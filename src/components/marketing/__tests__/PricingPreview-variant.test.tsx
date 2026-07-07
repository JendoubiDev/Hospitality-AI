import { describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import React from "react";

// MarketingNav/Footer (rendered in the public variant) use next/navigation +
// useSession; mock them so renderToString doesn't require a router context.
vi.mock("next/navigation", () => ({
  usePathname: () => "/pricing",
  useRouter: () => ({
    push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), forward: vi.fn(), prefetch: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/hooks/useSession", () => ({
  useSession: () => ({ user: null, loading: false, signOut: vi.fn() }),
}));

import { PricingPreview } from "../PricingPreview";

describe("PricingPreview variant", () => {
  it("preview variant shows the 'not active yet' banner", () => {
    const html = renderToString(<PricingPreview locale="en" variant="preview" />);
    expect(html).toContain("not active yet");
  });
  it("public variant hides the banner", () => {
    const html = renderToString(<PricingPreview locale="en" variant="public" />);
    expect(html).not.toContain("not active yet");
  });
  it("defaults to preview (banner shown)", () => {
    const html = renderToString(<PricingPreview locale="en" />);
    expect(html).toContain("not active yet");
  });
  it("public variant has the 'Start with Pro' CTA linking to /signup?plan=pro", () => {
    const html = renderToString(<PricingPreview locale="en" variant="public" />);
    expect(html).toContain("Start with Pro");
    expect(html).toContain("/signup?plan=pro");
  });
});
