import { createApiClient } from "./api-client";
import { NextResponse } from "next/server";

/**
 * Validates that the request is from an authenticated user.
 * Returns the Supabase client and user, or a 401 response.
 *
 * Usage in API routes:
 * ```ts
 * const auth = await requireAuth();
 * if (auth.error) return auth.error;
 * const { supabase, user } = auth;
 * ```
 */
export async function requireAuth() {
  const supabase = await createApiClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      supabase: null as never,
      user: null as never,
    };
  }

  return { error: null, supabase, user };
}
