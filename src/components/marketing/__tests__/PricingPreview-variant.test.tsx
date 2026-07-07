import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import React from "react";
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
});
