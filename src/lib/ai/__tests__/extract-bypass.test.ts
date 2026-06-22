import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Bypass returns canned fields ONLY when E2E_EXTRACT_BYPASS=true AND not Vercel
// production — same double-lock as E2E_OTP_BYPASS. Otherwise the real AI path runs.
const generateTextMock = vi.fn();
vi.mock("../provider-manager", () => ({
  aiProviderManager: { generateText: (...a: unknown[]) => generateTextMock(...a) },
}));

const OLD = { ...process.env };
const FRONT = "data:image/jpeg;base64,AAAA";

beforeEach(() => {
  vi.resetModules();
  generateTextMock.mockReset();
  delete process.env.E2E_EXTRACT_BYPASS;
  delete process.env.VERCEL_ENV;
});
afterEach(() => { process.env = { ...OLD }; });

describe("extractDocumentFields — E2E_EXTRACT_BYPASS", () => {
  it("returns canned high-confidence fields without calling the AI when bypass set (non-prod)", async () => {
    process.env.E2E_EXTRACT_BYPASS = "true";
    const { extractDocumentFields } = await import("../extract-document-fields");
    const r = await extractDocumentFields(FRONT, null);
    expect(generateTextMock).not.toHaveBeenCalled();
    expect(r.confidence).toBe("high");
    expect(r.firstName).toBeTruthy();
    expect(r.lastName).toBeTruthy();
    expect(r.docNumber).toBeTruthy();
  });

  it("ignores the bypass on Vercel production (calls the AI path)", async () => {
    process.env.E2E_EXTRACT_BYPASS = "true";
    process.env.VERCEL_ENV = "production";
    generateTextMock.mockResolvedValue({ text: "{}" });
    const { extractDocumentFields } = await import("../extract-document-fields");
    await extractDocumentFields(FRONT, null);
    expect(generateTextMock).toHaveBeenCalled();
  });

  it("calls the AI path normally when the bypass is unset", async () => {
    generateTextMock.mockResolvedValue({ text: "{}" });
    const { extractDocumentFields } = await import("../extract-document-fields");
    await extractDocumentFields(FRONT, null);
    expect(generateTextMock).toHaveBeenCalled();
  });
});
