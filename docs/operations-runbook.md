Operations runbook — monitoring, backups, and incident response

Monitoring
- Sentry: capture server & client errors, set up Slack routing for critical alerts
- Cron/Background job monitoring: ensure demo cleanup, compliance retries, and other scheduled tasks run and report failures
- Stripe webhook monitoring: index failed events in stripe_webhook_logs for manual replay and debugging

Backups
- Daily DB snapshot backups via Supabase managed backups
- Weekly full export and a monthly off-site archive
- Periodically test restores in staging

Routine maintenance
- Apply migrations to staging first, confirm parity, then apply to production
- Regenerate/rotate external keys quarterly or on staff changes
- Audit access lists (Vercel team, Supabase admin) every 90 days

Incident response template
1. Triage: capture Sentry error, reproduce locally if possible, classify severity
2. Communication: notify stakeholders & create GitHub issue with incident label
3. Mitigation: if urgent, consider quick rollback of recent deploys or toggle feature flags to isolate faulty code
4. Recovery: apply the fix, run smoke tests, redeploy and monitor
5. Postmortem: write a short postmortem, root cause, and follow-up tasks; link it to the incident issue

Common runbook actions
- Replay Stripe webhook: use recorded event id in stripe_webhook_logs to reprocess
- Re-run failed Alloggiati submission: call POST /api/manager/bookings/[id]/compliance-test or the send endpoint if creds available
- Re-issue smart-lock code: POST /api/smart-lock with booking id (ownership checks apply)

Contact points
- On-call engineer: add Slack username and phone here (populate per org)
- Product manager: add contact info
- Legal / compliance: contact for guest-data retention decisions
