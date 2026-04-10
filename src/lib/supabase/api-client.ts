import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/**
 * Creates a Supabase client for API routes that respects RLS.
 * Uses the authenticated user's session from cookies.
 *
 * Use this instead of createAdminClient for all user-facing queries.
 * Only use createAdminClient for:
 * - Demo/seed creation
 * - Auth admin operations (createUser, deleteUser)
 * - Webhook handlers
 * - Operations that genuinely need to bypass RLS
 */
export async function createApiClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from Server Component — ignore
          }
        },
      },
    }
  );
}
