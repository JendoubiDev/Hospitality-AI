Architecture — High-level technical design

Stack summary
- Frontend: Next.js (App Router) + TypeScript, Tailwind CSS, agency-ds-v2 design system
- State: Zustand or React Context (lightweight client state)
- Backend: Next.js API routes (server-side) + Supabase (Postgres, Auth, Realtime)
- Payments: Stripe (Subscriptions, Checkout/PaymentIntents, Connect for multi-property)
- Storage: Supabase Storage (room photos, guest documents)
- Messaging: Resend (Email), WhatsApp via Twilio or Meta Cloud API
- AI: Anthropic Claude (provider-agnostic adapter pattern)
- Hosting: Vercel for frontend + edge; Supabase for DB + auth

Key components
- Widget (guest booking): thin embeddable/standalone page, mobile-first, no account required for guests. Routes: /widget/* or public property hub /h/[handle].
- Manager dashboard: /app/manager/* (protected). Tabs: Home, Bookings, Calendar, Inbox, Stats, Tasks, Settings
- API endpoints: /api/properties, /api/rooms, /api/bookings, /api/bookings/available, /api/payments, /api/messages, /api/smart-lock, /api/webhook/stripe, /api/webhook/whatsapp
- Background jobs / cron: demo cleanup, notification retries, compliance retries, scheduled P&L aggregation

Data flow highlights
- Booking sequence: widget → POST /api/bookings (availability checked, stripe payment intent / checkout created) → on success webhooks update booking status → notifications (WhatsApp/email) sent
- Compliance (Italy): Alloggiati Web SOAP client flow: generate token (WsKey), send ElencoSchedine array; failures are surfaced and gate access-code release
- Smart-lock: generate codes per booking via /api/smart-lock (3rd-party integration deferred)

Extensibility & gates
- Feature gating: RequireFeature/requireLimit helpers use `properties.plan` (authoritative) + settings; do not rely on `settings.plan` fallback
- AI and billing changes are flag-gated (REVENUE_MODEL, NEW_BILLING_ENABLED) to allow phased launch

Observability
- Sentry (server & client) for error monitoring
- Slack routing: per-pilot-host webhooks + channel mapping in src/lib/pilot-hosts.ts
- Stripe webhook logs table for idempotency and replay

Files of interest
- [CLAUDE.md](C:/Users/X1GEN8/Projects/Bedly.worktrees/push-to-hospitality-ai-repo/CLAUDE.md) — Project long-form notes and session changelog
- src/lib/supabase/* — Supabase clients
- src/instrumentation.ts — Sentry initialization
- supabase/migrations — DB migrations (NNN_snake_name.sql)

See docs/deployment.md and docs/setup.md for environment and deployment details.
