// Shared Didit OAuth2 client credentials token cache.
// Reused by liveness-didit.ts and face-match-didit.ts so a single auth
// call serves all Didit API requests within the same Lambda/Edge invocation.

const AUTH_URL =
  "https://auth.didit.me/auth/realms/didit-app/protocol/openid-connect/token";

let cachedToken: { value: string; expiresAt: number } | null = null;

export async function getAccessToken(): Promise<string> {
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
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    value: json.access_token,
    expiresAt: Date.now() + json.expires_in * 1000,
  };
  return cachedToken.value;
}
