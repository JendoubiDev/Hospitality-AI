import type {
  CheckEmailResponse,
  SendOtpResponse,
  VerifyOtpResponse,
} from "@/lib/supabase/types";

/**
 * Mock auth client for the passwordless v2 flow. Signatures mirror the future
 * `src/lib/api/auth.ts` (owner: @alijendoubi) so pages can swap the import at
 * integration time without further changes.
 *
 * Dev shortcut: any OTP is accepted if it equals `VALID_OTP`. The real backend
 * checks a Supabase-issued code — this mock just makes `/login/verify`
 * clickable in local dev without a real Resend/Supabase round-trip.
 */

const VALID_OTP = "123456";

// Seeded "known" accounts so you can test the returning-user path locally.
const KNOWN_OTP_EMAILS = new Set<string>([
  "demo@bedly.demo",
  "giuseppe@bedly.io",
]);
const KNOWN_GOOGLE_EMAILS = new Set<string>([
  "google-user@example.com",
]);

function normalize(email: string): string {
  return email.trim().toLowerCase();
}

async function delay(ms = 300): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

/**
 * Stub of `POST /api/auth/check-email`. Same signature as the real endpoint.
 * When the BE ships, swap the import:
 *   from "@/lib/mocks/auth"  →  from "@/lib/api/auth"
 */
export async function checkEmail(email: string): Promise<CheckEmailResponse> {
  await delay();
  const normalized = normalize(email);
  if (KNOWN_GOOGLE_EMAILS.has(normalized)) {
    return { exists: true, authMethod: "google" };
  }
  if (KNOWN_OTP_EMAILS.has(normalized)) {
    return { exists: true, authMethod: "otp" };
  }
  return { exists: false };
}

export async function sendOtp(params: {
  email: string;
  fullName?: string;
  marketingConsent?: boolean;
}): Promise<SendOtpResponse> {
  await delay(400);
  const normalized = normalize(params.email);
  if (KNOWN_GOOGLE_EMAILS.has(normalized)) {
    return { success: false, otpSent: false, reason: "google_only_account" };
  }
  return { success: true, otpSent: true };
}

export async function verifyOtp(params: {
  email: string;
  code: string;
  fullName?: string;
}): Promise<VerifyOtpResponse> {
  await delay(400);
  if (params.code !== VALID_OTP) {
    throw new Error("Invalid or expired code");
  }
  const normalized = normalize(params.email);
  const isNewUser = !KNOWN_OTP_EMAILS.has(normalized);
  if (isNewUser) KNOWN_OTP_EMAILS.add(normalized);
  return {
    success: true,
    userId: `mock-user-${normalized}`,
    isNewUser,
  };
}
