import { getAccessToken } from "./didit-client";

export interface DiditFaceMatchRaw {
  /** 0.0–1.0 similarity score returned by Didit. */
  score: number;
  /** Whether Didit's own threshold considers this a match. */
  isMatch: boolean;
  raw?: unknown;
}

const NULL_RESULT: DiditFaceMatchRaw = { score: 0, isMatch: false };

// Confirm exact URL at https://docs.didit.me before first production use.
// Override via DIDIT_FACE_COMPARE_URL env var if the endpoint path changes.
const FACE_URL =
  process.env.DIDIT_FACE_COMPARE_URL ?? "https://apx.didit.me/v1/face-compare/";

/**
 * Didit 1:1 face comparison — document photo vs selfie.
 *
 * Reuses the shared OAuth2 token from didit-client.ts (same credentials
 * as liveness, no extra env vars needed).
 *
 * Soft-fail: any network/API error returns { score: 0, isMatch: false }
 * so the orchestrator degrades to Claude-only rather than 5xx-ing.
 */
export async function compareWithDidit(
  docFrontBase64: string,
  selfieBase64: string,
): Promise<DiditFaceMatchRaw> {
  if (!process.env.DIDIT_CLIENT_ID || !process.env.DIDIT_CLIENT_SECRET) {
    console.warn("[face-match-didit] credentials not set — skipping face match");
    return NULL_RESULT;
  }
  try {
    const token = await getAccessToken();

    // Strip data URL prefix to get raw base64 bytes.
    const docBase64 = docFrontBase64.includes(",")
      ? docFrontBase64.split(",")[1]
      : docFrontBase64;
    const selfBase64 = selfieBase64.includes(",")
      ? selfieBase64.split(",")[1]
      : selfieBase64;

    const res = await fetch(FACE_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        source_image: docBase64,
        target_image: selfBase64,
      }),
    });

    if (!res.ok) {
      console.warn("[face-match-didit] API error:", res.status);
      return NULL_RESULT;
    }

    const data = (await res.json()) as Record<string, unknown>;

    // Flexible parsing — normalise different possible response field names.
    const rawScore =
      typeof data.similarity_score === "number"
        ? data.similarity_score
        : typeof data.score === "number"
        ? data.score
        : typeof data.match_score === "number"
        ? data.match_score
        : typeof data.confidence === "number"
        ? data.confidence
        : null;

    if (rawScore === null) {
      console.warn("[face-match-didit] no recognised score field in response:", Object.keys(data));
    }

    const score = Math.max(0, Math.min(1, rawScore ?? 0));

    const isMatch =
      typeof data.is_match === "boolean"
        ? data.is_match
        : typeof data.matched === "boolean"
        ? data.matched
        : false;

    return { score, isMatch, raw: data };
  } catch (err) {
    console.error(
      "[face-match-didit] check failed:",
      err instanceof Error ? err.message : err,
    );
    return NULL_RESULT;
  }
}
