import { getApiKey } from "./didit-client";

export interface LivenessResult {
  verdict: "pass" | "fail" | "review";
  score: number; // 0.0–1.0 (normalised from Didit's 0–100)
  raw?: unknown;
}

const NULL_RESULT: LivenessResult = { verdict: "review", score: 0 };

// Thresholds operate on the normalised 0-1 score.
const PASS_THRESHOLD = Number(process.env.DIDIT_LIVENESS_PASS_THRESHOLD ?? 0.7);
const FAIL_THRESHOLD = Number(process.env.DIDIT_LIVENESS_FAIL_THRESHOLD ?? 0.4);

// URL override for staging/sandbox environments.
const LIVENESS_URL =
  process.env.DIDIT_LIVENESS_URL ?? "https://verification.didit.me/v3/passive-liveness/";

/**
 * Runs Didit passive liveness detection on a selfie.
 *
 * Auth: x-api-key header (NOT OAuth2 — DIDIT_API_KEY env var).
 * Request: multipart/form-data with `user_image` binary field.
 * Response: { liveness: { status: "Approved"|"Declined", score: 0-100, ... } }
 *
 * Soft-fail: any network/API error returns { verdict: "review", score: 0 }
 * so the host review queue catches it without breaking the wizard.
 */
export async function checkLiveness(selfieBase64: string): Promise<LivenessResult> {
  if (!process.env.DIDIT_API_KEY) {
    console.warn("[liveness-didit] DIDIT_API_KEY not set — skipping liveness check");
    return NULL_RESULT;
  }
  try {
    const apiKey = getApiKey();

    // Convert base64 data URL to binary blob for multipart upload.
    const base64Data = selfieBase64.includes(",")
      ? selfieBase64.split(",")[1]
      : selfieBase64;
    const mimeMatch = selfieBase64.match(/data:([^;]+);base64,/);
    const mimeType = mimeMatch?.[1] ?? "image/jpeg";

    const binaryData = Buffer.from(base64Data, "base64");
    const formData = new FormData();
    formData.append("user_image", new Blob([binaryData], { type: mimeType }), "selfie.jpg");

    const res = await fetch(LIVENESS_URL, {
      method: "POST",
      headers: { "x-api-key": apiKey },
      body: formData,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn("[liveness-didit] API error:", res.status, errText.slice(0, 200));
      return NULL_RESULT;
    }

    const data = (await res.json()) as Record<string, unknown>;

    // Response: { liveness: { status: "Approved"|"Declined", score: 0-100, ... } }
    const liveness = data.liveness as Record<string, unknown> | undefined;
    const rawScore = typeof liveness?.score === "number" ? liveness.score : 0;
    const score = rawScore / 100; // normalise to 0–1
    const status = liveness?.status;

    const verdict: LivenessResult["verdict"] =
      status === "Approved" && score >= PASS_THRESHOLD
        ? "pass"
        : status === "Declined" || score <= FAIL_THRESHOLD
        ? "fail"
        : "review";

    return { verdict, score, raw: data };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const cause = err instanceof Error
      ? (err as Error & { cause?: unknown }).cause
      : undefined;
    console.error(
      "[liveness-didit] check failed:",
      message,
      cause ? `(cause: ${String(cause)})` : "",
    );
    return NULL_RESULT;
  }
}
