import { describe, it, expect, beforeEach, afterEach } from "vitest";

const ORIGINAL_ENV = { ...process.env };

describe("isTwilioVerifyConfigured", () => {
  beforeEach(() => {
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_VERIFY_SERVICE_SID;
  });
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("returns false when env vars are missing", async () => {
    const { isTwilioVerifyConfigured } = await import("../twilio");
    expect(isTwilioVerifyConfigured()).toBe(false);
  });

  it("returns true when all three env vars are set", async () => {
    process.env.TWILIO_ACCOUNT_SID = "ACxxx";
    process.env.TWILIO_AUTH_TOKEN = "token";
    process.env.TWILIO_VERIFY_SERVICE_SID = "VAxxx";
    const { isTwilioVerifyConfigured } = await import("../twilio");
    expect(isTwilioVerifyConfigured()).toBe(true);
  });
});
