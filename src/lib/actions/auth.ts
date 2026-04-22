"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { safeRedirectTarget } from "@/lib/auth/redirect";

type SignInResult =
  | { error: string; mfaRequired?: undefined; factorId?: undefined; redirectTo?: undefined }
  | { error?: undefined; mfaRequired: true; factorId: string; redirectTo: string };

/**
 * @deprecated Password sign-in has been replaced by the auth-v2 OTP flow.
 * FE should call POST /api/auth/send-otp + POST /api/auth/verify-otp directly.
 * Kept as a stub so FE imports still resolve during the FE migration window;
 * remove entirely once Giuseppe's feat/auth-v2-fe branch lands.
 */
export async function signIn(_formData: FormData): Promise<SignInResult> {
  return { error: "Password sign-in is disabled. Use the OTP flow." };
}

export async function verifyMfa(factorId: string, code: string, redirectTo?: string) {
  const supabase = await createClient();

  const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
  if (challengeError) {
    return { error: challengeError.message };
  }

  const { error: verifyError } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code,
  });

  if (verifyError) {
    return { error: verifyError.message };
  }

  redirect(safeRedirectTarget(redirectTo));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
