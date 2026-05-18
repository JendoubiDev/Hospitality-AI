import { describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import React from "react";

// The coming-soon page has no nav, but Logo / next imports may still pull in
// next/navigation transitively from sub-components. Mock defensively.
vi.mock("next/navigation", () => ({
  usePathname: () => "/coming-soon",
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

import ComingSoonPage from "@/app/coming-soon/page";

describe("/coming-soon — <main> landmark (WCAG 2.4.1 Bypass Blocks)", () => {
  it("renders exactly one <main> landmark", () => {
    const html = renderToString(<ComingSoonPage />);
    const mainCount = (html.match(/<main\b/g) || []).length;
    expect(mainCount).toBe(1);
  });
});
