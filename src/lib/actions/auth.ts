"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

/**
 * Only allow same-origin paths starting with a single "/". Reject "//evil.com"
 * protocol-relative targets and anything with a scheme. Falls back to the
 * default dashboard if the param is missing or unsafe.
 */
function safeRedirectTarget(raw: string | null | undefined, fallback = "/manager/home"): string {
  if (!raw || typeof raw !== "string") return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (raw.includes("\\")) return fallback;
  return raw;
}

export async function signIn(formData: FormData) {
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: formData.get("email") as string,
    password: formData.get("password") as string,
  });

  if (error) {
    return { error: error.message };
  }

  // Honor ?redirect=/manager/foo or ?next=/... set by middleware when an
  // unauthenticated user hits a protected page. Allowlisted to same-origin.
  const target = safeRedirectTarget(
    (formData.get("redirect") as string | null) ?? (formData.get("next") as string | null)
  );

  // Check if MFA is required
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const totpFactor = factors?.totp?.find((f) => f.status === "verified");

  if (totpFactor) {
    // MFA required — don't redirect, return factor info + the pending target
    // so verifyMfa can route the user to where they were originally going.
    return { mfaRequired: true, factorId: totpFactor.id, redirectTo: target };
  }

  redirect(target);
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
