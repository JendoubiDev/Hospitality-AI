/**
 * Tests for the de visu face-match helper (#248). Mocks the provider
 * manager so no Anthropic call is made. Pins the threshold-mapping logic
 * and the soft-fail behaviour the cron + dashboard depend on.
 */

import { describe, expect, it, vi, beforeEach } from "vitest";

const { generateTextMock } = vi.hoisted(() => ({ generateTextMock: vi.fn() }));

vi.mock("../provider-manager", () => ({
  aiProviderManager: {
    generateText: generateTextMock,
  },
}));

import { compareFaceWithDocument } from "../face-match";

const DOC_PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
const SELFIE_PHOTO = "data:image/jpeg;base64,iVBORw0KGgo=";

beforeEach(() => {
  generateTextMock.mockReset();
});

describe("compareFaceWithDocument", () => {
  it("pass: high score + pass verdict from model → pass", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        score: 0.92,
        verdict: "pass",
        notes: "facial features match",
      }),
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("pass");
    expect(res.score).toBe(0.92);
    expect(res.notes).toContain("facial");
  });

  it("fail: model verdict fail forces fail regardless of score", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        score: 0.6,
        verdict: "fail",
        notes: "different person",
      }),
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("fail");
  });

  it("fail: very low score triggers fail even when model said review", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        score: 0.2,
        verdict: "review",
        notes: "low light",
      }),
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("fail");
  });

  it("review: medium score with model 'review' verdict → review", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        score: 0.6,
        verdict: "review",
        notes: "sunglasses",
      }),
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("review");
  });

  it("review: pass verdict but score below threshold gets downgraded", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        score: 0.7,
        verdict: "pass",
        notes: "looks similar but not certain",
      }),
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    // 0.7 is below the 0.75 PASS threshold → review
    expect(res.verdict).toBe("review");
  });

  it("score is clamped to [0,1] when the model returns out-of-range", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        score: 1.4,
        verdict: "pass",
        notes: null,
      }),
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.score).toBe(1);
  });

  it("soft-fail: malformed JSON from model → review verdict, no throw", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: "Sorry I cannot compare these images.",
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("review");
    expect(res.score).toBe(0);
  });

  it("soft-fail: provider throws → review verdict, no throw to caller", async () => {
    generateTextMock.mockRejectedValueOnce(new Error("Anthropic timeout"));
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("review");
    expect(res.score).toBe(0);
  });

  it("missing data URL prefix → null result without calling AI", async () => {
    const res = await compareFaceWithDocument("", SELFIE_PHOTO);
    expect(generateTextMock).not.toHaveBeenCalled();
    expect(res.verdict).toBe("review");
  });

  it("both images forwarded to the model as 'image' parts", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({ score: 0.8, verdict: "pass", notes: "" }),
    });
    await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    const call = generateTextMock.mock.calls[0]?.[0];
    const parts = call.messages[0].content;
    const images = parts.filter((p: { type: string }) => p.type === "image");
    expect(images).toHaveLength(2);
  });

  it("notes trimmed to 200 chars to bound storage", async () => {
    const longNote = "a".repeat(500);
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({ score: 0.9, verdict: "pass", notes: longNote }),
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.notes?.length).toBe(200);
  });
});
