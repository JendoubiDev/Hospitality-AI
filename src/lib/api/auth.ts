import type {
  CheckEmailResponse,
  SendOtpResponse,
  VerifyOtpResponse,
} from "@/lib/supabase/types";

/**
 * Real API client for the passwordless auth v2 flow. Mirrors the signature
 * of `@/lib/mocks/auth` (deleted in this PR) so the FE pages swap the import
 * without any other change.
 *
 * Endpoints owned by @alijendoubi (see CODEOWNERS). Contract defined in
 * src/lib/validations.ts + src/lib/supabase/types.ts (PR #14).
 *
 * The `auth_check_email` RPC used by /api/auth/check-email is service_role
 * only — FE MUST call the REST endpoint, not supabase.rpc() client-side.
 */

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  // Endpoints that preserve uniform responses (check-email, send-otp on
  // rate-limited / google-only) return 200 with the typed body — those flow
  // through unchanged. Anything else (400 on verify-otp wrong code, 429, 5xx)
  // throws so pages can surface the BE's `error` message via their catch
  // block (matches the old mock behavior where an invalid code threw).
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `${path} failed: ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function checkEmail(email: string): Promise<CheckEmailResponse> {
  return postJson<CheckEmailResponse>("/api/auth/check-email", { email });
}

export async function sendOtp(params: {
  email: string;
  fullName?: string;
  marketingConsent?: boolean;
  locale?: "en" | "it" | "de" | "fr";
}): Promise<SendOtpResponse> {
  return postJson<SendOtpResponse>("/api/auth/send-otp", params);
}

export async function verifyOtp(params: {
  email: string;
  code: string;
  fullName?: string;
}): Promise<VerifyOtpResponse> {
  return postJson<VerifyOtpResponse>("/api/auth/verify-otp", params);
}
