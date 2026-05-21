import { compareWithClaude, type ClaudeFaceMatchRaw } from "./face-match-claude";
import { compareWithDidit, type DiditFaceMatchRaw } from "./face-match-didit";

export interface FaceMatchResult {
  /** 0.0 – 1.0 — final similarity score the host sees. In didit mode this
   *  is Didit's score (purpose-built CNN); falls back to Claude's
   *  estimate when Didit is unavailable. */
  score: number;
  /**
   * pass    — combined verdict is a confident match
   * fail    — combined verdict is a confident mismatch
   * review  — low quality / ambiguous / one provider down → defer to host
   */
  verdict: "pass" | "fail" | "review";
  /** Short human-readable reason — Claude's narration when available. */
  notes: string | null;
  /** Raw per-provider scores for audit + threshold tuning. Persisted on
   *  `booking_guests.extracted_fields.face_providers`. */
  providers: {
    didit: DiditFaceMatchRaw | null;
    claude: ClaudeFaceMatchRaw | null;
  };
}

const NULL_RESULT: FaceMatchResult = {
  score: 0,
  verdict: "review",
  notes: null,
  providers: { didit: null, claude: null },
};

// Read at call time so ops can adjust without redeploy and tests can override.
function diditPassThreshold(): number {
  const v = Number(process.env.DIDIT_FACE_PASS_THRESHOLD);
  return Number.isFinite(v) && v > 0 && v <= 1 ? v : 0.85;
}
const DIDIT_FAIL_THRESHOLD = 0.4;
// Claude thresholds preserved from the pre-Didit version so claude-only
// mode reproduces legacy behaviour byte-for-byte.
const CLAUDE_PASS_THRESHOLD = 0.75;
const CLAUDE_FAIL_THRESHOLD = 0.4;

type Mode = "didit" | "claude";
function resolveMode(): Mode {
  if (process.env.FACE_MATCH_PROVIDER?.toLowerCase() === "claude") return "claude";
  return "didit";
}

/**
 * Compare the face on the selfie with the face printed on the document.
 *
 * In didit mode runs Didit face-compare + Claude in parallel and combines:
 *   pass   only if didit.score ≥ 0.85 AND claude.verdict !== "fail"
 *   fail   if didit.score ≤ 0.40 OR claude.verdict === "fail"
 *   review otherwise
 *
 * In claude-only mode (emergency rollback via FACE_MATCH_PROVIDER=claude)
 * reproduces the pre-Didit logic exactly.
 *
 * Soft-fail: Didit down (raw absent → credentials missing or API error) →
 * falls through to Claude alone so the wizard keeps working.
 *
 * Required by IT ministerial circular 2024-11-18 (TULPS Art. 109).
 */
export async function compareFaceWithDocument(
  docFrontBase64: string,
  selfieBase64: string,
): Promise<FaceMatchResult> {
  if (!docFrontBase64?.startsWith("data:") || !selfieBase64?.startsWith("data:")) {
    return NULL_RESULT;
  }

  const mode = resolveMode();

  if (mode === "claude") {
    const claude = await compareWithClaude(docFrontBase64, selfieBase64);
    return combineClaudeOnly(claude);
  }

  const [diditSettled, claudeSettled] = await Promise.allSettled([
    compareWithDidit(docFrontBase64, selfieBase64),
    compareWithClaude(docFrontBase64, selfieBase64),
  ]);
  const didit = diditSettled.status === "fulfilled" ? diditSettled.value : null;
  const claude = claudeSettled.status === "fulfilled" ? claudeSettled.value : null;

  // `raw` is absent only on the soft-fail null result (credentials missing
  // or API error). Treat as provider down → fall through to Claude alone.
  if (!didit?.raw) return combineClaudeOnly(claude);

  const score = didit.score;
  let verdict: FaceMatchResult["verdict"];
  if (score >= diditPassThreshold() && claude?.verdict !== "fail") verdict = "pass";
  else if (score <= DIDIT_FAIL_THRESHOLD || claude?.verdict === "fail") verdict = "fail";
  else verdict = "review";

  return {
    score,
    verdict,
    notes: claude?.notes ?? null,
    providers: { didit, claude },
  };
}

function combineClaudeOnly(claude: ClaudeFaceMatchRaw | null): FaceMatchResult {
  if (!claude) return NULL_RESULT;

  let verdict: FaceMatchResult["verdict"];
  if (claude.verdict === "pass" && claude.score >= CLAUDE_PASS_THRESHOLD) verdict = "pass";
  else if (claude.verdict === "fail" || claude.score <= CLAUDE_FAIL_THRESHOLD) verdict = "fail";
  else verdict = "review";

  return {
    score: claude.score,
    verdict,
    notes: claude.notes,
    providers: { didit: null, claude },
  };
}
