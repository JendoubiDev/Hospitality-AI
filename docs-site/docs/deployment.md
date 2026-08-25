Deployment — staging & production

Hosting and infra
- Frontend & server: Vercel (App Router is deployed there)
- Database & Auth & Storage: Supabase (staging + production projects)
- Stripe: Connect accounts for hosts (Stripe dashboard + webhooks)

Pre-deploy checks
1. Ensure migrations are applied to target DB (run supabase migrations or apply via MCP)
2. Verify env vars in target environment (Vercel project): SUPABASE_* keys, STRIPE_*, RESEND_API_KEY, DIDIT_API_KEY, SENTRY_DSN
3. Ensure plan `properties.plan` parity across staging/production to avoid accidental downgrades (see Session 11 note: plan column is authoritative)

Deploy steps (push-based)
- Merge into main (or promoted branch) → Vercel auto-deploy runs
- In CI, run tests: pnpm test (unit) + pnpm e2e (playwright) as configured
- After deploy, run sanity smoke tests: booking flow (sandbox card), webhook replay, cron-run check

Applying migrations
- Add new migration file in supabase/migrations with the next free NNN (zero-padded)
- Use `supabase migration` tooling or MCP to apply to staging first
- Confirm schema and RLS policies, then apply to production

Webhooks and secrets
- Configure Stripe webhook endpoint in Stripe dashboard to point to /api/webhook/stripe
- Configure Slack webhooks for pilot hosts and Sentry forwarding as necessary
- Ensure webhook signing secrets are set in Vercel env

Rollback plan
- If a DB migration is destructive, have a rollback migration ready and run it manually
- For code rollbacks, revert to the previous commit and re-deploy via Vercel

Operational checklist after promote
- Verify Sentry errors (no new critical exceptions)
- Verify scheduled cron jobs (demo cleanup, access-info-send retry)
- Verify Stripe webhooks processed and no unpaid bookings stuck
