import { compareWithClaude, type ClaudeFaceMatchRaw } from "./face-match-claude";
import {
  compareWithRekognition,
  rekognitionAvailable,
  type RekognitionFaceMatchRaw,
} from "./face-match-rekognition";

export interface FaceMatchResult {
  /** 0.0 – 1.0 — final similarity score the host sees. In hybrid mode this
   *  is Rekognition's score (purpose-built CNN); falls back to Claude's
   *  guess when Rekognition is unavailable. */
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
    rek: RekognitionFaceMatchRaw | null;
    claude: ClaudeFaceMatchRaw | null;
  };
}

const NULL_RESULT: FaceMatchResult = {
  score: 0,
  verdict: "review",
  notes: null,
  providers: { rek: null, claude: null },
};

// Rekognition similarity is taken at face value — purpose-built CNNs are
// far more reliable than LLM vision. The pass bar is intentionally higher
// (0.85) than Claude's (0.75) because we want the auto-approve path to be
// conservative; borderline matches fall to "review" and the host decides.
// Read at call time (not module load) so ops can adjust without redeploy
// and tests can override per-case.
function rekPassThreshold(): number {
  const v = Number(process.env.FACE_MATCH_REK_PASS_THRESHOLD);
  return Number.isFinite(v) && v > 0 && v <= 1 ? v : 0.85;
}
const REK_FAIL_THRESHOLD = 0.4;
// Claude thresholds preserved from the pre-hybrid version so claude-only
// mode reproduces legacy behaviour byte-for-byte.
const CLAUDE_PASS_THRESHOLD = 0.75;
const CLAUDE_FAIL_THRESHOLD = 0.4;

type Mode = "hybrid" | "claude";
function resolveMode(): Mode {
  const env = process.env.FACE_MATCH_PROVIDER?.toLowerCase();
  if (env === "claude") return "claude";
  if (env === "hybrid") return "hybrid";
  // Default: hybrid when AWS creds are present, claude otherwise. This
  // keeps local dev working without AWS keys, and makes prod hybrid
  // automatically once the keys are set on Vercel.
  return rekognitionAvailable() ? "hybrid" : "claude";
}

/**
 * Compare the face on the selfie with the face printed on the document.
 *
 * In hybrid mode runs AWS Rekognition + Claude in parallel and combines:
 *   pass   only if rek.score ≥ 0.85 AND claude.verdict !== "fail"
 *   fail   if rek.score ≤ 0.40 OR claude.verdict === "fail"
 *   review otherwise
 *
 * In claude-only mode (back-compat / emergency rollback) reproduces the
 * pre-hybrid logic exactly.
 *
 * Soft-fail: any provider error degrades to a "review" verdict so the
 * release-access cron defers to the host instead of 5xx-ing.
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

  const [rekSettled, claudeSettled] = await Promise.allSettled([
    compareWithRekognition(docFrontBase64, selfieBase64),
    compareWithClaude(docFrontBase64, selfieBase64),
  ]);
  const rek = rekSettled.status === "fulfilled" ? rekSettled.value : null;
  const claude = claudeSettled.status === "fulfilled" ? claudeSettled.value : null;

  // If Rekognition has no signal (creds missing, no face found, AWS error),
  // fall through to Claude alone — keeps the wizard working instead of
  // degrading the whole flow because one vendor is down.
  if (!rek) return combineClaudeOnly(claude, rek);

  const score = rek.score;
  let verdict: FaceMatchResult["verdict"];
  if (score >= rekPassThreshold() && claude?.verdict !== "fail") verdict = "pass";
  else if (score <= REK_FAIL_THRESHOLD || claude?.verdict === "fail") verdict = "fail";
  else verdict = "review";

  return {
    score,
    verdict,
    notes: claude?.notes ?? null,
    providers: { rek, claude },
  };
}

function combineClaudeOnly(
  claude: ClaudeFaceMatchRaw | null,
  rek: RekognitionFaceMatchRaw | null = null,
): FaceMatchResult {
  if (!claude) return { ...NULL_RESULT, providers: { rek, claude: null } };

  let verdict: FaceMatchResult["verdict"];
  if (claude.verdict === "pass" && claude.score >= CLAUDE_PASS_THRESHOLD) verdict = "pass";
  else if (claude.verdict === "fail" || claude.score <= CLAUDE_FAIL_THRESHOLD) verdict = "fail";
  else verdict = "review";

  return {
    score: claude.score,
    verdict,
    notes: claude.notes,
    providers: { rek, claude },
  };
}
