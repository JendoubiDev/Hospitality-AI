Security & privacy — important practices

Secrets management
- Never commit secrets to source. Use Vercel env vars and Supabase project secrets.
- Keep a small set of service accounts with minimal scopes (Stripe restricted keys for webhook verification, Resend key, Didit/Anthropic keys).
- Rotate keys on suspected compromise; use short-lived tokens where supported.

Authentication & authorization
- Supabase Auth for managers and collaborators; RLS to enforce access control
- Use server-side service role key only where necessary (server routes /cron)
- Role-based access: manager vs collaborator — manager has full property scope, collaborator limited via team_members.property_ids

GDPR & data retention
- Provide account deletion endpoint: `/api/account/delete` (OTP or typed email confirm) — archive or hard-delete depending on retained compliance data
- Audit logs for administrative actions; store minimal PII with retention policies applied

Provider hardening
- Wrap calls to external providers (AI, Didit, Alloggiati) with timeouts and circuit-breaker behavior. Return 503 with a short message when upstream fails
- Validate and sanitize any host-provided free-text that can end up in AI prompts to reduce prompt-injection risk (use fenced tokens and escape host-provided fields)

Web security
- Set CSP headers, X-Frame-Options, HSTS
- Validate Webhook signatures (Stripe signature verification), and use idempotency through stripe_webhook_logs

Incident response
- Sentry for errors and alerts; route critical alerts to Slack channels per pilot host
- Have a known rollback plan for code and DB; maintain backups and test restores

Notes
- `plan` column is authoritative — be careful when writing migrations that modify billing/plan-related columns (see Session 11 incident)
