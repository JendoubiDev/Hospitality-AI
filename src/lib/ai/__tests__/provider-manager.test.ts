import { beforeEach, describe, expect, it, vi } from "vitest";

const generateTextMock = vi.fn();
const usageLogMock = vi.fn();

vi.mock("ai", () => ({
  generateText: (args: unknown) => generateTextMock(args),
}));

vi.mock("@ai-sdk/anthropic", () => ({
  anthropic: (model: string) => ({ provider: "anthropic", model }),
}));

vi.mock("../usage-logger", () => ({
  estimateTokens: (value: unknown) => (value == null ? 0 : Math.ceil(JSON.stringify(value).length / 4)),
  AIUsageLogger: { log: (entry: unknown) => usageLogMock(entry) },
}));

const { AIProviderManager } = await import("../provider-manager");

beforeEach(() => {
  generateTextMock.mockReset();
  usageLogMock.mockReset();
  process.env.AI_PROVIDER_PRIORITY = "claude,fallback";
  process.env.AI_RETRY_ATTEMPTS = "0";
  process.env.AI_TIMEOUT_MS = "5000";
  delete process.env.AI_CLAUDE_MODEL;
  delete process.env.AI_FALLBACK_MODEL;
});

describe("AIProviderManager", () => {
  it("falls back to the secondary provider after a rate limit", async () => {
    generateTextMock
      .mockRejectedValueOnce(new Error("429 rate limit"))
      .mockResolvedValueOnce({
        text: "fallback response",
        usage: { inputTokens: 10, outputTokens: 3, totalTokens: 13 },
        totalUsage: { inputTokens: 10, outputTokens: 3, totalTokens: 13 },
      });

    const manager = new AIProviderManager();
    const result = await manager.generateText({
      feature: "test-feature",
      propertyId: "property-a",
      userId: "user-a",
      prompt: "hello",
    });

    expect(result.text).toBe("fallback response");
    expect(result.fallbackUsed).toBe(true);
    expect(generateTextMock).toHaveBeenCalledTimes(2);
    expect(generateTextMock.mock.calls[1]?.[0]).toMatchObject({ model: "openai/gpt-5.4-mini" });
    expect(usageLogMock.mock.calls.map((call) => call[0].status)).toEqual(["failed", "fallback_used"]);
  });

  it("uses configured provider order and model names", async () => {
    process.env.AI_PROVIDER_PRIORITY = "fallback";
    process.env.AI_FALLBACK_MODEL = "google/gemini-3.1-flash";
    generateTextMock.mockResolvedValueOnce({
      text: "ok",
      usage: { inputTokens: 4, outputTokens: 1, totalTokens: 5 },
      totalUsage: { inputTokens: 4, outputTokens: 1, totalTokens: 5 },
    });

    const manager = new AIProviderManager();
    const result = await manager.generateText({
      feature: "test-feature",
      prompt: "hello",
    });

    expect(result.modelName).toBe("google/gemini-3.1-flash");
    expect(generateTextMock.mock.calls[0]?.[0]).toMatchObject({ model: "google/gemini-3.1-flash" });
  });
});
