import { describe, it, expect } from "vitest";
import { runInBatches } from "../batch";

describe("runInBatches", () => {
  it("processes every item and preserves order", async () => {
    const results = await runInBatches([1, 2, 3, 4, 5], async (n) => n * 2, 2);
    expect(results.map((r) => (r.status === "fulfilled" ? r.value : null))).toEqual([2, 4, 6, 8, 10]);
  });

  it("isolates a rejection to its own item (others still fulfil)", async () => {
    const results = await runInBatches([1, 2, 3], async (n) => {
      if (n === 2) throw new Error("boom");
      return n;
    }, 2);
    expect(results[0].status).toBe("fulfilled");
    expect(results[1].status).toBe("rejected");
    expect(results[2].status).toBe("fulfilled");
  });

  it("passes the absolute index to the callback", async () => {
    const results = await runInBatches(["a", "b", "c"], async (_v, i) => i, 2);
    expect(results.map((r) => (r.status === "fulfilled" ? r.value : null))).toEqual([0, 1, 2]);
  });

  it("handles an empty list", async () => {
    expect(await runInBatches([], async (x) => x)).toEqual([]);
  });
});
