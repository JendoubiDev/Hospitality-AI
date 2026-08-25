API reference — routes summary

General
- All API endpoints live under /api/
- Server-side endpoints use Supabase service role where needed and perform ownership checks for manager routes
- All write endpoints are ownership-checked and validated with Zod schemata

Key endpoints
- /api/properties/ [GET, POST, PUT, DELETE] — CRUD for properties (manager-only for write)
- /api/rooms/ [GET, POST, PUT, DELETE] — Rooms/units CRUD
- /api/bookings/ [POST] — Create booking (widget) — checks availability, calculates price, creates Stripe payment intent/Checkout Session
- /api/bookings/available [GET] — Check availability for a given date range
- /api/bookings/[id] [GET, PUT, DELETE] — Booking detail and update actions (confirm, cancel)
- /api/payments/stripe-webhook [POST] — Stripe webhook receiver (idempotent by event_id), logs to stripe_webhook_logs and updates booking/payment rows
- /api/messages/ [POST] — Send message (email/whatsapp) + AI suggestion pipeline
- /api/smart-lock/ [POST] — Generate/revoke smart lock codes (3rd-party integration)
- /api/webhook/whatsapp [POST] — Incoming WhatsApp messages (provider-adapter) to unified inbox
- /api/demo/create [POST] — Create demo sandbox property for e2e and local testing

Errors & codes
- 4xx: validation errors (400), unauthorized (401), forbidden (403), not found (404)
- 5xx: provider outage (503) for downstream AI/Didit/Alloggiati failures — routes wrap provider calls with try/catch and return clean JSON 503 errors

Contracts and schema
- Request/response schemas use Zod; see src/lib/schemas for canonical definitions
- All endpoints return { success: boolean, data?: any, error?: {code, message} }

Notes
- Use route-level try/catch and return short, actionable messages for integration partners
- For long-running operations (Alloggiati submit), return a 202 with a job id and surface progress via /api/bookings/[id]/compliance
