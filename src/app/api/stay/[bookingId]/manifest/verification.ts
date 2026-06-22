// Server-side biometric trust for the booker manifest PATCH.
//
// The stay-portal main wizard (booker) has no `booking_guests` row at
// extract-doc time, so the wizard threads `documentId` through to the
// manifest PATCH. Two holes followed from trusting that client payload:
//   #285 — a forged `documentId` (any UUID) passed the `document_id IS NULL`
//          finalisation gate, releasing access codes with no real document.
//   #303 — forged `faceMatchVerdict:"pass"` set `face_verified=true` with no
//          biometric check having run.
//
// Both are closed the same way: extract-doc persists the authoritative
// scores onto `guest_documents.ai_result`, and the PATCH derives everything
// from that server row — never from the client.

export type FaceAiSnapshot = {
  faceMatchScore?: number | null;
  faceMatchVerdict?: "pass" | "fail" | "review" | null;
  livenessScore?: number | null;
  livenessVerdict?: "pass" | "fail" | "review" | null;
};

/**
 * Build the `booking_guests` face/liveness columns from the SERVER-side
 * extract-doc snapshot (`guest_documents.ai_result`). `face_verified` is
 * recomputed from the stored verdicts — client-supplied scores/verdicts are
 * never an input here. Returns `{}` when no face check ran (no selfie), so
 * the caller leaves those columns untouched.
 */
export function serverFaceFields(
  aiResult: unknown,
  now: string,
): Record<string, unknown> {
  const ai = (aiResult ?? {}) as FaceAiSnapshot;
  const ran = ai.faceMatchScore != null || ai.faceMatchVerdict != null;
  if (!ran) return {};
  return {
    face_match_score: ai.faceMatchScore ?? null,
    liveness_score: ai.livenessScore ?? null,
    liveness_verdict: ai.livenessVerdict ?? null,
    face_verified_by: "ai",
    face_verified_at: now,
    // Both checks must pass. A "review"/"fail"/missing verdict → not verified,
    // sending the guest to the host's manual review queue.
    face_verified: ai.faceMatchVerdict === "pass" && ai.livenessVerdict === "pass",
  };
}

/**
 * Returns the first `documentId` that does NOT belong to this booking's
 * `guest_documents` rows (i.e. forged or cross-booking), or `null` if every
 * supplied id is valid. `undefined` entries (autosave rows that haven't
 * produced a document yet) are ignored.
 */
export function firstUnknownDocumentId(
  documentIds: Array<string | undefined>,
  validIds: Set<string>,
): string | null {
  for (const id of documentIds) {
    if (id !== undefined && !validIds.has(id)) return id;
  }
  return null;
}
