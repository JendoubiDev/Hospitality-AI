import { createApiClient } from "./api-client";
import { NextResponse } from "next/server";

/**
 * Validates that the request is from an authenticated user.
 * Returns the Supabase client and user, or a 401 response.
 *
 * Pass `requireMfa: true` for sensitive mutators to enforce AAL2 (TOTP
 * challenge completed). Without it, a stolen password at AAL1 is enough.
 *
 * Usage in API routes:
 * ```ts
 * const auth = await requireAuth();
 * if (auth.error) return auth.error;
 * const { supabase, user } = auth;
 *
 * // For sensitive endpoints:
 * const auth = await requireAuth({ requireMfa: true });
 * if (auth.error) return auth.error;
 * ```
 */
export async function requireAuth(opts?: { requireMfa?: boolean }) {
  const supabase = await createApiClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      supabase: null as never,
      user: null as never,
    };
  }

  if (opts?.requireMfa) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    // Only block if the user has a TOTP factor enrolled (nextLevel === 'aal2')
    // but hasn't completed the challenge yet (currentLevel !== 'aal2').
    // Users without MFA enrolled are not affected.
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      return {
        error: NextResponse.json({ error: "MFA required" }, { status: 403 }),
        supabase: null as never,
        user: null as never,
      };
    }
  }

  return { error: null, supabase, user };
}
