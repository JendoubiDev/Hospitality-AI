import { describe, it, expect } from "vitest";
import { rateLimit } from "../rate-limit";

describe("rateLimit", () => {
  it("allows first request", async () => {
    const result = await rateLimit("test-1", 5, 60000);
    expect(result.success).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it("decrements remaining on each request", async () => {
    const key = "test-decrement-" + Date.now();
    await rateLimit(key, 5, 60000);
    const result = await rateLimit(key, 5, 60000);
    expect(result.remaining).toBe(3);
  });

  it("blocks after max requests", async () => {
    const key = "test-block-" + Date.now();
    for (let i = 0; i < 3; i++) {
      await rateLimit(key, 3, 60000);
    }
    const result = await rateLimit(key, 3, 60000);
    expect(result.success).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it("resets after window expires", async () => {
    const key = "test-reset-" + Date.now();
    await rateLimit(key, 1, 10); // 10ms window

    await new Promise((r) => setTimeout(r, 15)); // wait 15ms

    const result = await rateLimit(key, 1, 10);
    expect(result.success).toBe(true);
  });

  it("different keys are independent", async () => {
    const key1 = "test-indep-a-" + Date.now();
    const key2 = "test-indep-b-" + Date.now();
    await rateLimit(key1, 1, 60000);
    await rateLimit(key1, 1, 60000); // blocked

    const result = await rateLimit(key2, 1, 60000);
    expect(result.success).toBe(true);
  });
});
