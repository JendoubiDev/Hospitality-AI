// Didit API key helper.
//
// Didit's Verification API uses a static x-api-key header — NOT OAuth2 Bearer tokens.
// The old client-credentials flow against auth.didit.me was incorrect (that hostname
// does not exist → ENOTFOUND → "fetch failed" on every call).
//
// Required env var: DIDIT_API_KEY
// Optional URL overrides: DIDIT_LIVENESS_URL, DIDIT_FACE_COMPARE_URL

export function getApiKey(): string {
  const key = process.env.DIDIT_API_KEY;
  if (!key) throw new Error("DIDIT_API_KEY not configured");
  return key;
}
