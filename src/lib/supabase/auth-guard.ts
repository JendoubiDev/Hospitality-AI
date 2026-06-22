import { createApiClient } from "./api-client";
import { createAdminClient } from "./admin";
import { NextResponse } from "next/server";

/**
 * Validates that the request is from an authenticated user.
 * Returns the Supabase client and user, or a 401/403 response.
 *
 * Options:
 *   requireMfa     — enforce AAL2 (TOTP challenge completed)
 *   requireOwner   — block team collaborators; only property owners pass.
 *                    Collaborators are restricted to Tasks + Settings routes
 *                    server-side (C-2 fix). Apply to any route that accesses
 *                    guest PII, payments, document signed-URLs, or mutations
 *                    outside the collaborator allowlist.
 *
 * Usage in API routes:
 * ```ts
 * const auth = await requireAuth();
 * if (auth.error) return auth.error;
 *
 * // For owner-only endpoints:
 * const auth = await requireAuth({ requireOwner: true });
 * if (auth.error) return auth.error;
 * ```
 */
export async function requireAuth(opts?: { requireMfa?: boolean; requireOwner?: boolean }) {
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

  // C-2: Server-side role enforcement. Collaborators (team_members rows) must
  // not access routes outside their allowed set (Tasks + Settings). Any route
  // that handles guest PII, payments, document files, or owner-level mutations
  // should pass requireOwner: true.
  if (opts?.requireOwner) {
    const admin = createAdminClient();
    const { data: membership } = await admin
      .from("team_members")
      .select("id")
      .eq("auth_user_id", user.id)
      .eq("active", true)
      .limit(1)
      .maybeSingle();
    if (membership) {
      return {
        error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
        supabase: null as never,
        user: null as never,
      };
    }
  }

  return { error: null, supabase, user };
}

/**
 * Resolves the role of the current authenticated user for a given property.
 * Returns 'owner', 'collaborator', or null if not authenticated / not a member.
 */
export async function getCallerRole(userId: string): Promise<"owner" | "collaborator" | null> {
  const admin = createAdminClient();
  const { data: member } = await admin
    .from("team_members")
    .select("role")
    .eq("auth_user_id", userId)
    .eq("active", true)
    .limit(1)
    .maybeSingle();
  if (member) return "collaborator";

  const { data: owned } = await admin
    .from("properties")
    .select("id")
    .eq("owner_user_id", userId)
    .limit(1)
    .maybeSingle();
  return owned ? "owner" : null;
}
