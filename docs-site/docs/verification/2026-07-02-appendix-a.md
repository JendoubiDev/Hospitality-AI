# Appendix A Verification — 2026-07-02

Source: [Bedly-Architectural-Review-2026-06-30.pdf](file:///C:/Users/X1GEN8/Downloads/Bedly-Architectural-Review-2026-06-30.pdf), Section 12 Appendix A.

Automated static checks: `node scripts/verify-appendix-a.mjs`

## Checklist

| ID | Check | Staging | Production | Notes |
|----|-------|---------|------------|-------|
| A-1 | Anon `GET /rest/v1/rooms?select=id,access_info` returns empty/denied | ☐ | ☐ | Migration 108 |
| A-2 | Anon `GET /rest/v1/messages?select=*` returns empty/denied | ☐ | ☐ | Migration 110 |
| C-3 | `bookings_no_overlap` constraint exists | ☐ | ☐ | `SELECT conname FROM pg_constraint WHERE conname='bookings_no_overlap';` |
| B-5 | `UPSTASH_REDIS_REST_URL` set on Vercel | ☐ | ☐ | Rate limits fail open without it |
| B-1 | Purge cron removes docs for `checked-out` stays >6mo | ☐ | ☐ | Seed test booking + run cron |
| E2E | Layer A green on `main` | ☐ | — | GitHub Actions `E2E` workflow |

## Static verification (code)

Run on any checkout:

```bash
node scripts/verify-appendix-a.mjs
```

With Supabase env (staging or production anon key):

```bash
export NEXT_PUBLIC_SUPABASE_URL=...
export NEXT_PUBLIC_SUPABASE_ANON_KEY=...
node scripts/verify-appendix-a.mjs
```

## Phase 0 status

All Phase 0 blockers from the audit roadmap are implemented in migrations 108–111 and promoted PRs #346–#354. This checklist confirms they are **live**, not just merged.

## P1 remainder (epic #357)

Tracked separately in `docs/superpowers/plans/2026-06-30-p1-scale-hardening.md`. Growth gate = **E-1** (queue) + **E-3** (tested DR runbook).
