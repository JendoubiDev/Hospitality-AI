/**
 * Tests for the face-match orchestrator (Didit primary + Claude fallback).
 *
 * Mocks the per-provider modules so no Anthropic or Didit API call is made.
 * Pins the combine rules + soft-fail behaviour the cron + dashboard depend on.
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const { compareClaudeMock, compareDiditMock } = vi.hoisted(() => ({
  compareClaudeMock: vi.fn(),
  compareDiditMock: vi.fn(),
}));

vi.mock("../face-match-claude", () => ({
  compareWithClaude: compareClaudeMock,
}));
vi.mock("../face-match-didit", () => ({
  compareWithDidit: compareDiditMock,
}));

import { compareFaceWithDocument } from "../face-match";

const DOC_PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
const SELFIE_PHOTO = "data:image/jpeg;base64,iVBORw0KGgo=";

// Helper: Didit success response (raw must be set to signal "provider up").
const diditOk = (score: number, isMatch = true) => ({ score, isMatch, raw: {} });

const originalEnv = { ...process.env };

beforeEach(() => {
  compareClaudeMock.mockReset();
  compareDiditMock.mockReset();
  process.env.FACE_MATCH_PROVIDER = "didit";
  delete process.env.DIDIT_FACE_PASS_THRESHOLD;
});

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("compareFaceWithDocument — didit mode", () => {
  it("pass: didit high + claude not-fail → pass with didit score", async () => {
    compareDiditMock.mockResolvedValueOnce(diditOk(0.93));
    compareClaudeMock.mockResolvedValueOnce({ score: 0.8, verdict: "pass", notes: "facial features match" });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("pass");
    expect(res.score).toBe(0.93);
    expect(res.notes).toContain("facial");
    expect(res.providers.didit?.score).toBe(0.93);
    expect(res.providers.claude?.verdict).toBe("pass");
  });

  it("fail: didit high but claude verdict 'fail' vetoes the pass", async () => {
    compareDiditMock.mockResolvedValueOnce(diditOk(0.95));
    compareClaudeMock.mockResolvedValueOnce({ score: 0.5, verdict: "fail", notes: "different hairline" });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("fail");
  });

  it("fail: didit below the fail floor → fail regardless of claude", async () => {
    compareDiditMock.mockResolvedValueOnce(diditOk(0.2, false));
    compareClaudeMock.mockResolvedValueOnce({ score: 0.9, verdict: "pass", notes: "looks same" });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("fail");
  });

  it("review: didit between thresholds → review", async () => {
    compareDiditMock.mockResolvedValueOnce(diditOk(0.7, false));
    compareClaudeMock.mockResolvedValueOnce({ score: 0.7, verdict: "review", notes: "sunglasses" });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("review");
  });

  it("didit above pass bar + claude 'review' → still pass (didit is authoritative)", async () => {
    compareDiditMock.mockResolvedValueOnce(diditOk(0.9));
    compareClaudeMock.mockResolvedValueOnce({ score: 0.6, verdict: "review", notes: "low light" });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("pass");
  });

  it("didit down (no raw) → falls through to claude-only verdict", async () => {
    // Soft-fail result: raw is absent
    compareDiditMock.mockResolvedValueOnce({ score: 0, isMatch: false });
    compareClaudeMock.mockResolvedValueOnce({ score: 0.92, verdict: "pass", notes: "match" });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("pass");
    expect(res.score).toBe(0.92);
    expect(res.providers.didit).toBeNull();
  });

  it("both providers fail → review verdict, no throw", async () => {
    compareDiditMock.mockRejectedValueOnce(new Error("Didit down"));
    compareClaudeMock.mockRejectedValueOnce(new Error("Anthropic down"));
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("review");
    expect(res.score).toBe(0);
  });

  it("threshold env override is honoured", async () => {
    process.env.DIDIT_FACE_PASS_THRESHOLD = "0.95";
    compareDiditMock.mockResolvedValueOnce(diditOk(0.9));
    compareClaudeMock.mockResolvedValueOnce({ score: 0.9, verdict: "pass", notes: "match" });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    // 0.9 is below the lifted bar 0.95 → review
    expect(res.verdict).toBe("review");
  });
});

describe("compareFaceWithDocument — claude-only (legacy / rollback)", () => {
  beforeEach(() => {
    process.env.FACE_MATCH_PROVIDER = "claude";
  });

  it("does not call didit at all", async () => {
    compareClaudeMock.mockResolvedValueOnce({ score: 0.9, verdict: "pass", notes: "match" });
    await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(compareDiditMock).not.toHaveBeenCalled();
  });

  it("reproduces legacy verdict mapping: pass requires score ≥ 0.75", async () => {
    compareClaudeMock.mockResolvedValueOnce({ score: 0.7, verdict: "pass", notes: "looks similar but not certain" });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("review");
  });

  it("legacy fail floor at 0.4", async () => {
    compareClaudeMock.mockResolvedValueOnce({ score: 0.2, verdict: "review", notes: "low light" });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("fail");
  });

  it("legacy pass when score ≥ 0.75 and verdict pass", async () => {
    compareClaudeMock.mockResolvedValueOnce({ score: 0.92, verdict: "pass", notes: "match" });
    const res = await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(res.verdict).toBe("pass");
  });
});

describe("compareFaceWithDocument — auto mode detection", () => {
  it("no FACE_MATCH_PROVIDER → didit mode (didit called)", async () => {
    delete process.env.FACE_MATCH_PROVIDER;
    compareDiditMock.mockResolvedValueOnce(diditOk(0.9));
    compareClaudeMock.mockResolvedValueOnce({ score: 0.8, verdict: "pass", notes: null });
    await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(compareDiditMock).toHaveBeenCalled();
  });

  it("FACE_MATCH_PROVIDER=claude → claude only, didit not called", async () => {
    process.env.FACE_MATCH_PROVIDER = "claude";
    compareClaudeMock.mockResolvedValueOnce({ score: 0.9, verdict: "pass", notes: null });
    await compareFaceWithDocument(DOC_PHOTO, SELFIE_PHOTO);
    expect(compareDiditMock).not.toHaveBeenCalled();
  });
});

describe("compareFaceWithDocument — input guards", () => {
  it("missing data URL prefix → null result without calling providers", async () => {
    const res = await compareFaceWithDocument("", SELFIE_PHOTO);
    expect(compareClaudeMock).not.toHaveBeenCalled();
    expect(compareDiditMock).not.toHaveBeenCalled();
    expect(res.verdict).toBe("review");
    expect(res.score).toBe(0);
  });
});
