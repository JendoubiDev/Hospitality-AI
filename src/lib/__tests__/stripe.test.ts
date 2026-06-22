import { describe, it, expect } from "vitest";
import { assertSafeStripeKey } from "../stripe";

describe("assertSafeStripeKey", () => {
  it("throws on a live key in preview", () => {
    expect(() => assertSafeStripeKey("sk_live_abc", "preview")).toThrow(
      /live Stripe key/,
    );
  });

  it("throws on a live key in development", () => {
    expect(() => assertSafeStripeKey("sk_live_abc", "development")).toThrow(
      /live Stripe key/,
    );
  });

  it("allows a live key in production", () => {
    expect(() => assertSafeStripeKey("sk_live_abc", "production")).not.toThrow();
  });

  it("allows a test key in preview", () => {
    expect(() => assertSafeStripeKey("sk_test_abc", "preview")).not.toThrow();
  });

  it("allows a live key in local dev (VERCEL_ENV undefined)", () => {
    expect(() => assertSafeStripeKey("sk_live_abc", undefined)).not.toThrow();
  });

  it("is a no-op when no key is set", () => {
    expect(() => assertSafeStripeKey(undefined, "preview")).not.toThrow();
  });
});
