Database — schema, migrations, and conventions

Core tables
- properties — id, name, address, description, photos[], settings (jsonb), plan (NOT NULL DEFAULT 'free'), billing_model, archived_at
- rooms — id, property_id, name, type, price, max_guests, unit_kind, bathrooms, photos[], access_info
- bookings — id, room_id, guest_id, check_in, check_out, status, total, paid, extras (jsonb), channel, booking_ref, compliance_alert_sent_at
- guests — id, name, email, phone, language, visits_count, last_stay
- payments — id, booking_id, amount, method, stripe_id, status, created_at
- guest_documents — id, booking_guest_id, type, url, mime_type, verified
- tasks, messages, reviews, expenses, smart_lock_codes, audit_logs

Migrations
- Named supabase/migrations/NNN_description.sql with zero-padded NNN
- Always use the next free number — CI will fail if duplicate prefixes exist
- Write idempotent migrations (IF NOT EXISTS / CREATE OR REPLACE)
- Apply to staging first; confirm parity then apply to production

RLS & security
- RLS policies are enabled and tested for each table in supabase migrations
- Use service_role key only on server-side contexts (never on client)

Conventions & important notes
- The `plan` column on properties is authoritative. Do not rely on `settings.plan` for feature gating (Session 11 incident).
- Backfills that change `plan` should be done via a migration and reviewed carefully
- Store PII with retention rules and support deletion/archival pathways for GDPR compliance (see docs/security.md)

Backups & restores
- Regular DB backups via Supabase managed backups or pg_dump scheduled jobs
- Test restores periodically in a staging environment

Helpful files
- supabase/migrations — review sequential migration files for schema changes
- e2e/fixtures/seed.sql — seeds used by tests and CI
