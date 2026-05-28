import { getApiKey } from "./didit-client";

export interface DiditFaceMatchRaw {
  /** 0.0–1.0 similarity score (normalised from Didit's 0–100). */
  score: number;
  /** Whether Didit's own threshold considers this a match. */
  isMatch: boolean;
  raw?: unknown;
}

const NULL_RESULT: DiditFaceMatchRaw = { score: 0, isMatch: false };

// URL override for staging/sandbox environments.
const FACE_URL =
  process.env.DIDIT_FACE_COMPARE_URL ?? "https://verification.didit.me/v3/face-match/";

/** Convert a base64 data URL to a binary Blob for multipart upload. */
function toBlob(base64: string): { blob: Blob; ext: string } {
  const data = base64.includes(",") ? base64.split(",")[1] : base64;
  const mimeMatch = base64.match(/data:([^;]+);base64,/);
  const mime = mimeMatch?.[1] ?? "image/jpeg";
  const ext = mime.split("/")[1]?.split("+")[0] ?? "jpg";
  return { blob: new Blob([Buffer.from(data, "base64")], { type: mime }), ext };
}

/**
 * Didit 1:1 face comparison — document photo vs selfie.
 *
 * Auth: x-api-key header (NOT OAuth2 — DIDIT_API_KEY env var).
 * Request: multipart/form-data with `ref_image` (document) + `user_image` (selfie).
 * Response: { face_match: { status: "Approved"|"Declined", score: 0-100, ... } }
 *
 * Soft-fail: any network/API error returns { score: 0, isMatch: false }
 * so the orchestrator degrades to Claude-only rather than 5xx-ing.
 */
export async function compareWithDidit(
  docFrontBase64: string,
  selfieBase64: string,
): Promise<DiditFaceMatchRaw> {
  if (!process.env.DIDIT_API_KEY) {
    console.warn("[face-match-didit] DIDIT_API_KEY not set — skipping face match");
    return NULL_RESULT;
  }
  try {
    const apiKey = getApiKey();

    const { blob: refBlob, ext: refExt } = toBlob(docFrontBase64);  // document = reference
    const { blob: userBlob, ext: userExt } = toBlob(selfieBase64);  // selfie = candidate

    const formData = new FormData();
    formData.append("ref_image", refBlob, `document.${refExt}`);
    formData.append("user_image", userBlob, `selfie.${userExt}`);

    const res = await fetch(FACE_URL, {
      method: "POST",
      headers: { "x-api-key": apiKey },
      body: formData,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn("[face-match-didit] API error:", res.status, errText.slice(0, 200));
      return NULL_RESULT;
    }

    const data = (await res.json()) as Record<string, unknown>;

    // Response: { face_match: { status: "Approved"|"Declined", score: 0-100, ... } }
    const faceMatch = data.face_match as Record<string, unknown> | undefined;
    const rawScore = typeof faceMatch?.score === "number" ? faceMatch.score : null;

    if (rawScore === null) {
      console.warn("[face-match-didit] no score in response:", Object.keys(data));
    }

    const score = Math.max(0, Math.min(1, (rawScore ?? 0) / 100)); // normalise to 0–1
    const isMatch = faceMatch?.status === "Approved";

    return { score, isMatch, raw: data };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const cause = err instanceof Error
      ? (err as Error & { cause?: unknown }).cause
      : undefined;
    console.error(
      "[face-match-didit] check failed:",
      message,
      cause ? `(cause: ${String(cause)})` : "",
    );
    return NULL_RESULT;
  }
}
