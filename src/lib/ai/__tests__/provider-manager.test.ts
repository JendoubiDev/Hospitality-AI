import { beforeEach, describe, expect, it, vi } from "vitest";

const generateTextMock = vi.fn();
const streamTextMock = vi.fn();
const usageLogMock = vi.fn();

vi.mock("ai", () => ({
  generateText: (args: unknown) => generateTextMock(args),
  streamText: (args: unknown) => streamTextMock(args),
  gateway: (model: string) => ({ provider: "gateway", model }),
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
  streamTextMock.mockReset();
  usageLogMock.mockReset();
  delete process.env.AI_PROVIDER_PRIORITY;
  process.env.AI_RETRY_ATTEMPTS = "0";
  process.env.AI_TIMEOUT_MS = "5000";
  delete process.env.AI_CLAUDE_MODEL;
  delete process.env.AI_FALLBACK_MODEL;
});

describe("AIProviderManager", () => {
  it("succeeds on the first attempt with the default configuration (Claude first, never reaches the fallback)", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: "hello from claude",
      usage: { inputTokens: 5, outputTokens: 3, totalTokens: 8 },
      totalUsage: { inputTokens: 5, outputTokens: 3, totalTokens: 8 },
    });

    const manager = new AIProviderManager();
    const result = await manager.generateText({
      feature: "test-feature",
      propertyId: "property-a",
      userId: "user-a",
      prompt: "hello",
    });

    expect(result.text).toBe("hello from claude");
    expect(result.fallbackUsed).toBe(false);
    expect(result.providerId).toBe("claude");
    expect(generateTextMock).toHaveBeenCalledTimes(1);
    expect(generateTextMock.mock.calls[0]?.[0]).toMatchObject({ model: { provider: "anthropic" } });
    expect(usageLogMock.mock.calls[0]?.[0].status).toBe("success");
  });

  it("uses the configured Claude model name", async () => {
    process.env.AI_CLAUDE_MODEL = "claude-haiku-4-5-20251001";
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

    expect(result.modelName).toBe("claude-haiku-4-5-20251001");
    expect(generateTextMock.mock.calls[0]?.[0]).toMatchObject({
      model: { provider: "anthropic", model: "claude-haiku-4-5-20251001" },
    });
  });

  it("E-6: uses the gateway fallback model when explicitly configured", async () => {
    process.env.AI_PROVIDER_PRIORITY = "fallback";
    process.env.AI_FALLBACK_MODEL = "openai/gpt-5.4-mini";
    generateTextMock.mockResolvedValueOnce({
      text: "hello from gateway",
      usage: { inputTokens: 5, outputTokens: 3, totalTokens: 8 },
      totalUsage: { inputTokens: 5, outputTokens: 3, totalTokens: 8 },
    });

    const manager = new AIProviderManager();
    const result = await manager.generateText({ feature: "test-feature", prompt: "hello" });

    expect(result.text).toBe("hello from gateway");
    expect(result.providerId).toBe("fallback");
    expect(generateTextMock.mock.calls[0]?.[0]).toMatchObject({
      model: { provider: "gateway", model: "openai/gpt-5.4-mini" },
    });
  });

  it("E-6: default priority falls back to the gateway when Claude fails", async () => {
    generateTextMock
      .mockRejectedValueOnce(new Error("Anthropic 503 overloaded"))
      .mockResolvedValueOnce({
        text: "hello from gateway",
        usage: { inputTokens: 5, outputTokens: 3, totalTokens: 8 },
        totalUsage: { inputTokens: 5, outputTokens: 3, totalTokens: 8 },
      });

    const manager = new AIProviderManager();
    const result = await manager.generateText({ feature: "test-feature", prompt: "hello" });

    expect(result.text).toBe("hello from gateway");
    expect(result.providerId).toBe("fallback");
    expect(result.fallbackUsed).toBe(true);
    expect(generateTextMock).toHaveBeenCalledTimes(2);
  });

  it("allowFallback:false pins to the primary provider — identity data never reaches the gateway", async () => {
    generateTextMock.mockRejectedValue(new Error("Anthropic 503 overloaded"));

    const manager = new AIProviderManager();
    await expect(
      manager.generateText({ feature: "face-match", prompt: "img", allowFallback: false }),
    ).rejects.toThrow();

    // Every attempt went to Claude; the gateway was never tried.
    for (const call of generateTextMock.mock.calls) {
      expect(call[0]).toMatchObject({ model: { provider: "anthropic" } });
    }
  });

  it("throws a clear error when both Claude and the gateway fail", async () => {
    generateTextMock.mockRejectedValue(new Error("both down"));

    const manager = new AIProviderManager();
    await expect(
      manager.generateText({ feature: "test-feature", prompt: "hello" })
    ).rejects.toThrow("AI providers are temporarily unavailable");
    expect(generateTextMock).toHaveBeenCalledTimes(2);
  });

  describe("streamText (D-6)", () => {
    it("streams via the primary Claude model and returns the SDK result", () => {
      const fakeResult = { toTextStreamResponse: () => "RESP" };
      streamTextMock.mockReturnValueOnce(fakeResult);

      const manager = new AIProviderManager();
      const result = manager.streamText({ feature: "concierge", system: "sys", messages: [{ role: "user", content: "hi" }] });

      expect(result).toBe(fakeResult);
      expect(streamTextMock).toHaveBeenCalledTimes(1);
      expect(streamTextMock.mock.calls[0]?.[0]).toMatchObject({ model: { provider: "anthropic" }, maxRetries: 0 });
    });

    it("logs usage (success) when the stream's onFinish fires", () => {
      streamTextMock.mockReturnValueOnce({ toTextStreamResponse: () => "RESP" });
      const manager = new AIProviderManager();
      manager.streamText({ feature: "concierge", system: "sys", messages: [{ role: "user", content: "hi" }] });

      const { onFinish } = streamTextMock.mock.calls[0]?.[0] as { onFinish: (e: unknown) => void };
      onFinish({ text: "done", usage: { inputTokens: 4, outputTokens: 2, totalTokens: 6 } });

      expect(usageLogMock.mock.calls[0]?.[0]).toMatchObject({ feature: "concierge", status: "success", provider: "claude" });
    });
  });

  describe("prompt caching (D-11)", () => {
    it("wraps a string system as a cache-controlled SystemModelMessage when enableCaching", () => {
      streamTextMock.mockReturnValueOnce({ toTextStreamResponse: () => "RESP" });
      new AIProviderManager().streamText({ feature: "concierge", system: "STABLE", enableCaching: true, messages: [{ role: "user", content: "hi" }] });
      const arg = streamTextMock.mock.calls[0]?.[0] as { system: unknown };
      expect(arg.system).toEqual([
        { role: "system", content: "STABLE", providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } } },
      ]);
    });

    it("passes system as a plain string when caching is off", async () => {
      generateTextMock.mockResolvedValueOnce({ text: "ok", usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 } });
      await new AIProviderManager().generateText({ feature: "translate", system: "SYS", prompt: "hola" });
      expect((generateTextMock.mock.calls[0]?.[0] as { system: unknown }).system).toBe("SYS");
    });
  });
});
