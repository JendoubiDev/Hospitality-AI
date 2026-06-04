import { describe, it, expect } from "vitest";
import { serverFaceFields, firstUnknownDocumentId } from "../verification";

const NOW = "2026-06-04T00:00:00.000Z";

describe("serverFaceFields — #303 (face_verified derived from server snapshot only)", () => {
  it("face_verified=true only when BOTH face match and liveness pass", () => {
    const fields = serverFaceFields(
      { faceMatchScore: 0.92, faceMatchVerdict: "pass", livenessScore: 0.91, livenessVerdict: "pass" },
      NOW,
    );
    expect(fields.face_verified).toBe(true);
    expect(fields.face_match_score).toBe(0.92);
    expect(fields.liveness_score).toBe(0.91);
    expect(fields.liveness_verdict).toBe("pass");
    expect(fields.face_verified_by).toBe("ai");
    expect(fields.face_verified_at).toBe(NOW);
  });

  it("face_verified=false when liveness only reviews", () => {
    const fields = serverFaceFields(
      { faceMatchScore: 0.92, faceMatchVerdict: "pass", livenessScore: 0.4, livenessVerdict: "review" },
      NOW,
    );
    expect(fields.face_verified).toBe(false);
  });

  it("face_verified=false when face match fails", () => {
    const fields = serverFaceFields(
      { faceMatchScore: 0.1, faceMatchVerdict: "fail", livenessScore: 0.91, livenessVerdict: "pass" },
      NOW,
    );
    expect(fields.face_verified).toBe(false);
  });

  it("returns no fields when no face check ran (no selfie)", () => {
    expect(serverFaceFields(null, NOW)).toEqual({});
    expect(serverFaceFields({}, NOW)).toEqual({});
  });

  it("ignores any forged client-style booleans embedded in the snapshot", () => {
    // Even if a stored blob somehow carried a `face_verified:true`, the result
    // is recomputed from the verdicts — a forged 'fail' stays false.
    const fields = serverFaceFields(
      { faceMatchVerdict: "fail", livenessVerdict: "fail", face_verified: true },
      NOW,
    );
    expect(fields.face_verified).toBe(false);
  });
});

describe("firstUnknownDocumentId — #285 (reject documentId not owned by this booking)", () => {
  const valid = new Set(["doc-a", "doc-b"]);

  it("returns null when every supplied documentId is valid", () => {
    expect(firstUnknownDocumentId(["doc-a", undefined, "doc-b"], valid)).toBeNull();
  });

  it("flags an arbitrary/forged documentId", () => {
    expect(firstUnknownDocumentId(["doc-a", "forged-uuid"], valid)).toBe("forged-uuid");
  });

  it("ignores undefined (autosave rows without a document yet)", () => {
    expect(firstUnknownDocumentId([undefined, undefined], valid)).toBeNull();
  });
});
