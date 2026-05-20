export interface LivenessResult {
  verdict: "pass" | "fail" | "review";
  score: number; // 0.0–1.0
  raw?: unknown;
}

const NULL_RESULT: LivenessResult = { verdict: "review", score: 0 };

// Thresholds — tune after pilot data.
const PASS_THRESHOLD = Number(process.env.DIDIT_LIVENESS_PASS_THRESHOLD ?? 0.70);
const FAIL_THRESHOLD = Number(process.env.DIDIT_LIVENESS_FAIL_THRESHOLD ?? 0.40);

const AUTH_URL =
  "https://auth.didit.me/auth/realms/didit-app/protocol/openid-connect/token";
const LIVENESS_URL = "https://apx.didit.me/v1/liveness/";

let cachedToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - 10_000) {
    return cachedToken.value;
  }
  const clientId = process.env.DIDIT_CLIENT_ID;
  const clientSecret = process.env.DIDIT_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("DIDIT_CLIENT_ID / DIDIT_CLIENT_SECRET not configured");
  }
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  });
  const res = await fetch(AUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!res.ok) {
    throw new Error(`Didit auth failed: ${res.status}`);
  }
  const json = await res.json() as { access_token: string; expires_in: number };
  cachedToken = {
    value: json.access_token,
    expiresAt: Date.now() + json.expires_in * 1000,
  };
  return cachedToken.value;
}

/**
 * Runs Didit passive liveness detection on a selfie.
 *
 * Soft-fail: any network/API error returns { verdict: "review", score: 0 }
 * so the host review queue catches it without breaking the wizard.
 */
export async function checkLiveness(selfieBase64: string): Promise<LivenessResult> {
  if (!process.env.DIDIT_CLIENT_ID || !process.env.DIDIT_CLIENT_SECRET) {
    console.warn("[liveness-didit] credentials not set — skipping liveness check");
    return NULL_RESULT;
  }
  try {
    const token = await getAccessToken();

    // Strip the data URL prefix to get raw base64.
    const base64Data = selfieBase64.includes(",")
      ? selfieBase64.split(",")[1]
      : selfieBase64;

    const res = await fetch(LIVENESS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ image: base64Data }),
    });

    if (!res.ok) {
      console.warn("[liveness-didit] API error:", res.status);
      return NULL_RESULT;
    }

    const data = await res.json() as Record<string, unknown>;

    // Didit returns `liveness_score` (0–1) and `is_live` boolean.
    // Normalise both shapes in case the API version differs.
    const score =
      typeof data.liveness_score === "number"
        ? data.liveness_score
        : typeof data.score === "number"
        ? data.score
        : 0;

    const verdict: LivenessResult["verdict"] =
      score >= PASS_THRESHOLD
        ? "pass"
        : score <= FAIL_THRESHOLD
        ? "fail"
        : "review";

    return { verdict, score, raw: data };
  } catch (err) {
    console.error("[liveness-didit] check failed:", err instanceof Error ? err.message : err);
    return NULL_RESULT;
  }
}
