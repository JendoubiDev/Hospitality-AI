import { describe, expect, it } from "vitest";
import { computeClientConfig } from "../context";

describe("computeClientConfig (UI mirror of the server resolver)", () => {
  it("per_unit pro exposes ai_concierge; legacy pro does not", () => {
    expect(computeClientConfig("pro", "per_unit").features).toContain("ai_concierge");
    expect(computeClientConfig("pro", "legacy").features).not.toContain("ai_concierge");
  });
});
