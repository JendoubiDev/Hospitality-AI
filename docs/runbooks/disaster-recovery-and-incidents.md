# Disaster Recovery & Incident Runbook

**Owner:** Giuseppe · **Last updated:** 2026-07-02 · Audit item **E-3 / E-7 (P1)**.

Single-region: Vercel `fra1` + Supabase `eu-central-1`. No read replicas, no automatic failover. This runbook is the manual playbook until multi-region is justified (post-PMF).

> ⚠️ **Not yet rehearsed.** The restore procedure below is documented but must be **tested once** against a throwaway project to confirm the steps + measure real RPO/RTO. Until then, treat the RPO/RTO numbers as targets, not guarantees.

---

## 1. Health & readiness probes

| Endpoint | Purpose | Semantics |
|---|---|---|
| `GET /api/health` | Liveness + env-presence (fast). "Process up, secrets configured." Detailed checks gated behind `x-cron-secret`. | 200 always if serving |
| `GET /api/readiness` | **Deep** readiness — real DB round-trip, bounded (3s). "Can this instance serve real traffic?" | **200 ready / 503 not_ready** |

Use `/api/readiness` for the deploy smoke-test gate and uptime monitors that should page on a DB-connectivity loss; `/api/health` for a lightweight up/down ping.

---

## 2. Backups & restore (Supabase PITR)

- **What's backed up:** the entire Postgres database (all tables) via Supabase's automated backups + Point-in-Time Recovery (PITR). Storage buckets (`documents`, etc.) are backed up by Supabase Storage separately.
- **Retention / RPO:** confirm the plan's PITR window in the Supabase dashboard (Project → Database → Backups). **Target RPO: ≤ 5 min** (PITR granularity). *Verify + record the actual window.*
- **RTO target:** **≤ 1 hour** to restore + re-point the app. *Measure during the rehearsal.*

### Restore procedure (production data loss / corruption)
1. **Stop the bleed:** if corruption is ongoing (bad migration, runaway job), pause the offending path first — disable the cron / revert the deploy — before restoring.
2. Supabase dashboard → prod project (`ffprvxvsjvaswwmzeizx`) → **Database → Backups / PITR** → choose the target timestamp (just before the incident).
3. Prefer **restore into a new project** first to validate the data, then cut over — avoids destroying current state if the timestamp is wrong.
4. Re-point the app: update `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` (+ anon key) on Vercel Production → **redeploy**.
5. Re-run migration parity check (`list_migrations` + probe the newest columns) — see CLAUDE.md "Database migrations".
6. Verify `/api/readiness` = 200 and a smoke booking.

### Migration safety (prevention)
Migrations are additive/backward-compatible, applied **staging-first, then prod BEFORE promoting code** (CLAUDE.md). Always parity-check prod before a promote.

---

## 3. Incident playbooks

### 3.1 🔴 All crons return 401 / nothing runs  *(happened 2026-07-02)*
**Symptom:** cron-driven data goes stale (iCal `last_synced_at` frozen, balances not charged, access codes not released, reminders silent) with **no errors** on the affected rows.
**Diagnose:** runtime logs (Vercel MCP `get_runtime_logs`, scope to a single deployment to avoid timeout) →
```
GET /api/cron/... 401   ← every cron
```
**Actual root cause (confirmed in prod 2026-07-02):** `requireCronAuth` required, in production, `request.headers.get("x-vercel-cron") === "1"` — **a header Vercel never sends.** Vercel's only cron-auth mechanism is `Authorization: Bearer $CRON_SECRET`; the scheduling header it *does* send is `x-vercel-cron-schedule` (the cron expression). So the phantom check was always `null → 401`, regardless of CRON_SECRET, from #148 (2026-05-05). A diagnostic proved it: `authMatches:true` (Bearer was fine) + `xVercelCron:null`. **CRON_SECRET was never the problem — don't chase it first.**
**Fix:** remove any check on `x-vercel-cron`; keep only the documented `Authorization: Bearer $CRON_SECRET` check (`src/lib/cron-auth.ts`). Verify logs flip `401 → 200` and `x-vercel-cron-schedule` shows a real schedule.
**First diagnostic step:** confirm WHICH check fails before touching env — a temporary log of `{secretSet, hasAuthHeader, authMatches, xVercelCron, xVercelCronSchedule}` (never the secret) settles it in one cron cycle. (Chasing CRON_SECRET first cost a wasted round on this incident.)
**Blast radius reference:** check the backlog before/after — scheduled `payments (kind='balance')` due, `bookings` pending access-release, stale `pending` bookings.

### 3.2 Stuck booking — paid but still `pending`
Guest paid, booking not confirmed. Check: `payments` (status for the booking), `stripe_webhook_logs` (a stuck `processing` row → C-6 auto-reclaims after 5 min; or a dropped event). Manual fix: `POST /api/bookings/[ref]/reconcile-stripe` (pulls truth from Stripe: payment + refunds). Correlate via `x-request-id` (response header) in the logs.

### 3.3 Balance charge failed / not collected
`charge-balances` cron. Check `payments (kind='balance', status in scheduled|failed)`. C-1 gives an atomic claim + idempotency key, so a retry never double-charges. Manual re-charge: `POST /api/bookings/charge-balance`.

### 3.4 Compliance submission / access-code not released
`access-info-send` cron + the `releaseAccessCodeIfReady` hard-gate (Epic #216). Check `compliance_submissions` per authority + `bookings.compliance_alert_sent_at`. Manual override: `POST /api/manager/bookings/[id]/release-access` (reason required, audited).

### 3.5 Queue (QStash) jobs failing / DLQ filling
E-1 workers (`/api/queue/*`). A non-2xx retries with backoff → DLQ after the configured attempts. Check the **Upstash QStash console** (Messages / DLQ). Worker rejects unsigned requests (401) — if legit jobs 401, verify `QSTASH_CURRENT_SIGNING_KEY` / `QSTASH_NEXT_SIGNING_KEY` on Vercel.

### 3.6 Rate limiting silently off
`UPSTASH_REDIS_REST_URL` missing on prod → per-IP limits degrade to per-instance in-memory. B-5 fires a `Sentry.captureMessage` at boot if it's unset — check Sentry.

### 3.7 AI provider outage
Guest concierge degrades to a friendly message (200, not 500). Manager AI tools (ai-reply, review-response, translate) return an error the host can retry; core messaging/reviews keep working. No action needed unless prolonged (then consider wiring the Gateway fallback — E-6).

---

## 4. Correlation (E-7)
Every request carries `x-request-id` (minted in `proxy.ts`, echoed on `/api` responses, readable via `getRequestId()`). Grab it from a failing response and grep the runtime logs to trace one request across the app + its `*_logs` tables. Standardize on `booking_ref` when discussing a specific booking.

---

## 5. Escalation
- Sentry (client + server + edge) → Slack per-host routing (`#pilot-*`).
- Vercel status: https://www.vercel-status.com · Supabase status: https://status.supabase.com
- Rehearse §2 and fill in the real RPO/RTO **before** onboarding beyond the pilot.
