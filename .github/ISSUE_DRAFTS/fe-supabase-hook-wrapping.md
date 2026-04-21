# Wrap direct Supabase client usage on FE into hooks (contract compliance)

## Context

`docs/WORKFLOW.md` bans direct imports of `@/lib/supabase/*` from `src/app/**/page.tsx` and `src/components/**`. All FE data access must go through `src/lib/api/` or an API route.

Today, 8 FE files bypass that rule and import `createClient` from `@/lib/supabase/client` directly. They fall into two patterns (auth-state and realtime), both legitimately need the browser Supabase client — but the contract says that client should only be instantiated inside hooks under `src/lib/hooks/` (owner: @galatigiuseppe), never in pages or components.

## Violations (8 files, 2 patterns)

### Pattern A — Auth / session state (5 files)

- [src/app/setup/page.tsx:6](src/app/setup/page.tsx) — `auth.getUser()` to prefill email
- [src/app/manager/settings/account/page.tsx:5](src/app/manager/settings/account/page.tsx) — password change + session actions
- [src/components/marketing/MarketingNav.tsx:18](src/components/marketing/MarketingNav.tsx) — session → Dashboard CTA
- [src/components/manager/Sidebar.tsx:7](src/components/manager/Sidebar.tsx) — session → role gating
- [src/components/manager/DemoBanner.tsx:4](src/components/manager/DemoBanner.tsx) — demo-status lookup

### Pattern B — Realtime subscriptions (3 files)

- [src/app/chat/[bookingId]/page.tsx:13](src/app/chat/[bookingId]/page.tsx) — messages channel
- [src/components/chat/GuestChat.tsx:11](src/components/chat/GuestChat.tsx) — guest chat channel
- [src/components/manager/NotificationBell.tsx:5](src/components/manager/NotificationBell.tsx) — notifications channel

## Proposed hooks (owner: @galatigiuseppe)

Create two hooks under `src/lib/hooks/`:

### `useSession.ts`

```ts
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

type State = { user: User | null; loading: boolean };

export function useSession(): State {
  const [state, setState] = useState<State>({ user: null, loading: true });
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) =>
      setState({ user: data.user, loading: false })
    );
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) =>
      setState({ user: session?.user ?? null, loading: false })
    );
    return () => sub.subscription.unsubscribe();
  }, []);
  return state;
}
```

### `useRealtimeChannel.ts`

```ts
"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

export function useRealtimeChannel(
  name: string,
  setup: (channel: RealtimeChannel) => void,
  deps: unknown[] = []
) {
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(name);
    setup(channel);
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
```

After these hooks exist, each FE file above changes to:
- Remove `import { createClient } from "@/lib/supabase/client"`
- Replace `supabase.auth.getUser()` with `useSession()`
- Replace ad-hoc `supabase.channel(...)` setup with `useRealtimeChannel(...)`

## Why this matters

1. **Workflow compliance** — `docs/WORKFLOW.md` is the declared contract.
2. **Testability** — hooks can be mocked; direct Supabase imports cannot.
3. **Observability** — central place to add auth-state logging / Sentry breadcrumbs.
4. **Realtime hygiene** — current code reconstructs channels on every mount; a shared hook enforces cleanup and can dedupe connections.

## Scope

- Create two hooks in `src/lib/hooks/` (FE-owned).
- Migrate the 8 files listed above.
- Add a lint rule (e.g. `no-restricted-imports`) under `.eslintrc` forbidding `@/lib/supabase/*` outside `src/lib/{supabase,actions,data,api,hooks}` and `src/app/api/`.

## Out of scope

- `src/lib/actions/**` and `src/app/api/**` — these legitimately import the server Supabase client, owned by @alijendoubi.

## Acceptance

- Grepping `from "@/lib/supabase/` inside `src/app/**/page.tsx`, `src/app/**/layout.tsx`, and `src/components/**` returns zero matches.
- `tsc --noEmit` + `vitest run` stay green.
- ESLint rule blocks regressions.
