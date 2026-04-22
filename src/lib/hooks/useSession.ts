"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

type SessionState = {
  user: User | null;
  loading: boolean;
};

export type UseSessionReturn = SessionState & {
  signOut: () => Promise<void>;
};

/**
 * Subscribes to Supabase auth session. The browser Supabase client is
 * instantiated here once per hook invocation, so pages and components
 * never need to import `@/lib/supabase/client` directly — the contract
 * declared in `docs/WORKFLOW.md` (src/lib/supabase/** is BE-owned).
 *
 * Returns the current user, a loading flag during the initial fetch, and
 * a `signOut` helper. The hook also listens to onAuthStateChange so a
 * sign-out or token refresh elsewhere in the app updates every consumer
 * automatically.
 */
export function useSession(): UseSessionReturn {
  const [state, setState] = useState<SessionState>({ user: null, loading: true });

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    supabase.auth.getUser().then(({ data }) => {
      if (cancelled) return;
      setState({ user: data.user, loading: false });
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (cancelled) return;
      setState({ user: session?.user ?? null, loading: false });
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    // onAuthStateChange will fire and update local state. Callers that need
    // to force a hard nav (e.g. to clear server-rendered cookies) should do
    // router.refresh() after awaiting this.
  }, []);

  return { ...state, signOut };
}
