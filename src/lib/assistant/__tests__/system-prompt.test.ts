import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { buildSystemPrompt } from "../system-prompt";

describe("buildSystemPrompt — timezone handling (#52)", () => {
  const realDate = Date;

  beforeEach(() => {
    // Freeze time at 2026-04-24 00:30 UTC — which is already 2026-04-24
    // in Europe/Rome (02:30 CEST) but was a FALSE "2026-04-23" under the
    // old UTC-only implementation for any host west of UTC. We pick a
    // value where UTC and Europe/Rome sit on opposite sides of midnight
    // to catch the off-by-one.
    const frozen = new Date("2026-04-24T00:30:00.000Z");
    class MockDate extends realDate {
      constructor() {
        super();
        return frozen as Date;
      }
      static now() {
        return frozen.getTime();
      }
    }
    // @ts-expect-error — intentional runtime override
    global.Date = MockDate;
  });

  afterEach(() => {
    global.Date = realDate;
    vi.restoreAllMocks();
  });

  it("renders today's date in Europe/Rome when no zone is provided (default)", () => {
    const prompt = buildSystemPrompt("Villa Test");
    expect(prompt).toContain("Today is 2026-04-24");
    expect(prompt).toContain("(Europe/Rome)");
  });

  it("uses the provided IANA timezone", () => {
    const prompt = buildSystemPrompt("Villa Test", "America/New_York");
    // 2026-04-24 00:30 UTC == 2026-04-23 20:30 America/New_York (EDT, UTC-4)
    expect(prompt).toContain("Today is 2026-04-23");
    expect(prompt).toContain("(America/New_York)");
  });

  it("falls back to UTC when the timezone string is invalid", () => {
    const prompt = buildSystemPrompt("Villa Test", "Not/A_Zone");
    // UTC midday of the frozen instant is 2026-04-24
    expect(prompt).toContain("Today is 2026-04-24");
  });

  it("includes the property name when provided", () => {
    const prompt = buildSystemPrompt("Casa Galati");
    expect(prompt).toContain("PROPERTY: Casa Galati");
  });

  it("falls back to a generic pronoun when no property name is given", () => {
    const prompt = buildSystemPrompt();
    expect(prompt).toContain("PROPERTY: the property");
  });
});
