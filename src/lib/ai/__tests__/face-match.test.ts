/**
 * Tests for the de visu face-match orchestrator (#248, #252).
 *
 * Mocks the per-provider modules so no Anthropic or AWS call is made.
 * Pins the combine rules + soft-fail behaviour the cron + dashboard
 * depend on, and verifies both modes (hybrid / claude-only).
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const { compareClaudeMock, compareRekMock, rekAvailableMock } = vi.hoisted(() => ({
  compareClaudeMock: vi.fn(),
  compareRekMock: vi.fn(),
  rekAvailableMock: vi.fn(),
}));

vi.mock("../face-match-claude", () => ({
  compareWithClaude: compareClaudeMock,
}));
vi.mock("../face-match-rekognition", () => ({
  compareWithRekognition: compareRekMock,
  rekognitionAvailable: rekAvailableMock,
}));

import { compareFaceWithDocument } from "../face-match";

const DOC_PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
const SELFIE_PHOTO = "data:image/jpeg;base64,iVBORw0KGgo=";

const originalEnv = { ...process.env };

beforeEach(() => {
  compareClaudeMock.mockReset();
  compareRekMock.mockReset();
  rekAvailableMock.mockReset().mockReturnValue(true);
  // Default each test to explicit hybrid so behaviour doesn't depend on
  // the inferred-from-env fallback. Individual tests can override.
  process.env.FACE_MATCH_PROVIDER = "hybrid";
  delete process.env.FACE_MATCH_REK_PASS_THRESHOLD;
});

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("compareFaceWithDocument — hybrid", () => {
  it("pass: rek high + claude not-fail → pass with rek score", async () => {
    compareRekMock.mockResolvedValueOnce({ score: 0.93 });
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.8,
      verdict: "pass",
      notes: "facial features match",
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("pass");
    expect(res.score).toBe(0.93);
    expect(res.notes).toContain("facial");
    expect(res.providers.rek?.score).toBe(0.93);
    expect(res.providers.claude?.verdict).toBe("pass");
  });

  it("fail: rek high but claude verdict 'fail' vetoes the pass", async () => {
    compareRekMock.mockResolvedValueOnce({ score: 0.95 });
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.5,
      verdict: "fail",
      notes: "different hairline",
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("fail");
  });

  it("fail: rek below the fail floor → fail regardless of claude", async () => {
    compareRekMock.mockResolvedValueOnce({ score: 0.2 });
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.9,
      verdict: "pass",
      notes: "looks same to me",
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("fail");
  });

  it("review: rek between thresholds → review", async () => {
    compareRekMock.mockResolvedValueOnce({ score: 0.7 });
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.7,
      verdict: "review",
      notes: "sunglasses",
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("review");
  });

  it("review: rek above pass bar but claude says review → still pass (rek is authoritative)", async () => {
    // Combine rule: pass requires claude !== "fail". "review" doesn't veto.
    compareRekMock.mockResolvedValueOnce({ score: 0.9 });
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.6,
      verdict: "review",
      notes: "low light",
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("pass");
  });

  it("rek down → falls through to claude-only verdict, claude scores preserved", async () => {
    compareRekMock.mockResolvedValueOnce(null);
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.92,
      verdict: "pass",
      notes: "match",
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("pass");
    expect(res.score).toBe(0.92);
    expect(res.providers.rek).toBeNull();
  });

  it("both providers fail → review verdict, no throw", async () => {
    compareRekMock.mockRejectedValueOnce(new Error("AWS down"));
    compareClaudeMock.mockRejectedValueOnce(new Error("Anthropic down"));
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("review");
    expect(res.score).toBe(0);
  });

  it("threshold env override is honoured", async () => {
    process.env.FACE_MATCH_REK_PASS_THRESHOLD = "0.95";
    compareRekMock.mockResolvedValueOnce({ score: 0.9 });
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.9,
      verdict: "pass",
      notes: "match",
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    // 0.9 is below the lifted bar 0.95 → review
    expect(res.verdict).toBe("review");
  });
});

describe("compareFaceWithDocument — claude-only (legacy / rollback)", () => {
  beforeEach(() => {
    process.env.FACE_MATCH_PROVIDER = "claude";
  });

  it("does not call rekognition at all", async () => {
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.9,
      verdict: "pass",
      notes: "match",
    });
    await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(compareRekMock).not.toHaveBeenCalled();
  });

  it("reproduces legacy verdict mapping: pass requires score ≥ 0.75", async () => {
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.7,
      verdict: "pass",
      notes: "looks similar but not certain",
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("review");
  });

  it("legacy fail floor at 0.4", async () => {
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.2,
      verdict: "review",
      notes: "low light",
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("fail");
  });

  it("legacy pass when score ≥ 0.75 and verdict pass", async () => {
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.92,
      verdict: "pass",
      notes: "match",
    });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("pass");
  });
});

describe("compareFaceWithDocument — auto mode detection", () => {
  it("no FACE_MATCH_PROVIDER + AWS creds present → hybrid", async () => {
    delete process.env.FACE_MATCH_PROVIDER;
    rekAvailableMock.mockReturnValue(true);
    compareRekMock.mockResolvedValueOnce({ score: 0.9 });
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.8,
      verdict: "pass",
      notes: null,
    });
    await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(compareRekMock).toHaveBeenCalled();
  });

  it("no FACE_MATCH_PROVIDER + AWS creds missing → claude only", async () => {
    delete process.env.FACE_MATCH_PROVIDER;
    rekAvailableMock.mockReturnValue(false);
    compareClaudeMock.mockResolvedValueOnce({
      score: 0.9,
      verdict: "pass",
      notes: null,
    });
    await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(compareRekMock).not.toHaveBeenCalled();
  });
});

describe("compareFaceWithDocument — input guards", () => {
  it("missing data URL prefix → null result without calling providers", async () => {
    const res = await compareFaceWithDocument("", SELFIE_PHOTO);
    expect(compareClaudeMock).not.toHaveBeenCalled();
    expect(compareRekMock).not.toHaveBeenCalled();
    expect(res.verdict).toBe("review");
    expect(res.score).toBe(0);
  });
});
