Local development setup — quick start

Prerequisites
- Node.js 18+ (LTS recommended)
- pnpm or npm (pnpm recommended)
- Git
- Docker (optional, for local Supabase)
- A GitHub account if pushing to remotes

1) Clone the repo
  git clone <repo-url>
  cd repo

2) Install dependencies
  pnpm install

3) Environment variables
- Copy the example env file: .env.example → .env
- Fill in required values:
  - NEXT_PUBLIC_SUPABASE_URL
  - NEXT_PUBLIC_SUPABASE_ANON_KEY
  - SUPABASE_SERVICE_ROLE_KEY (server-side only)
  - DATABASE_URL (optional for local PG)
  - STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY
  - RESEND_API_KEY, DIDIT_API_KEY (if using liveness)
  - SENTRY_DSN (optional)

4) Local Supabase (optional but recommended)
- Run a local Supabase instance using the official docker images or the Supabase CLI to mirror the DB schema.
- Apply migrations in supabase/migrations to the local instance.

5) Run the app
  pnpm dev
- Visit http://localhost:3000
- Manager routes are under /app/manager (requires authentication)

6) Seeding demo data
- There are demo endpoints (e.g., /api/demo/create) to create sandbox properties for quick testing.
- Check e2e/fixtures/seed.sql for DB seeds used by tests.

Notes & troubleshooting
- If e2e tests fail due to plan mismatch, ensure properties.plan is seeded correctly (seed.sql contains authoritative values).
- For any supabase auth template changes, use scripts/sync-supabase-auth.sh — do not edit in the Supabase dashboard directly.

Developer tips
- Use React DevTools + Zustand inspector for state
- Use the feature-flag env vars to gate experimental features
- Keep migrations idempotent (IF NOT EXISTS) and always use the next free NNN for new files
