# CLAUDE.md — Booking System Project

## Project Overview

Building an innovative room booking system for small hospitality businesses (B&Bs, boutique hotels, small guesthouses with 1-10 rooms). The goal is to be a simpler, faster, more user-friendly alternative to Lodgify and similar PMS platforms.

**Product name:** Bedly
**Demo property:** Casa Galati (Boutique Rooms, Toscana)
**Target market:** Small property managers in Europe, initially German/Italian/French-speaking markets
**Primary language:** English (documentation), multilingual product (EN, IT, DE, FR)

---

## Competitor Analysis — Lodgify

Lodgify is the primary competitor. Key findings from analysis:

### What Lodgify does well
- All-in-one PMS: channel manager, website builder, payment processing, guest communication
- 4.8/5 on Trustpilot (~1800 reviews), 93% UI satisfaction
- Strong OTA sync (Airbnb, Booking.com, Vrbo, Expedia)
- Pricing starts at $13-59/month depending on plan

### Lodgify weaknesses we exploit
1. **Setup takes ~3 months** to fully configure → We target 15 minutes
2. **Website builder is rigid** and generic → We offer a single beautiful booking page (Linktree-style)
3. **Calendar UI is clunky** → We build a smart, real-time calendar
4. **Mobile app is an afterthought** → We are mobile-first
5. **Analytics are shallow** — no real P&L per stay, no expense tracking
6. **Hidden fees** — Starter plan has 1.9% booking fee, dynamic pricing costs 0.8% extra
7. **Too complex** for small operators with 1-5 rooms
8. **No AI features** — manual messaging, manual translations, no smart suggestions

---

## Design Artifacts

### FigJam Board: "Booking system"
- **File key:** 9F2rmTDshAUi6jESI4C6sn
- Contains:
  - Guest Customer Journey (8 phases: Discovery → Post-Stay)
  - Manager Customer Journey (8 phases: Property Setup → Analytics & Retention)
  - Detailed User Flow for the booking process with decision points, error states, and edge cases
  - All content in English

### Interactive Prototypes (React JSX)
Two working prototypes were built:

1. **booking-flow-wireframe.jsx** — Guest booking flow (mobile-first, 390px)
   - 5-step flow: Dates → Room → Extras → Guest Info → Payment → Confirmation
   - Interactive calendar with range selection
   - Room cards with amenities and pricing
   - Extras toggle (breakfast, parking, transfer, late checkout)
   - Guest info form (no account required)
   - Payment method selection (Apple Pay, Google Pay, Card)
   - Confirmation with booking ID, WhatsApp integration, calendar add

2. **manager-dashboard-wireframe.jsx** — Manager dashboard (mobile-first, 390px)
   - 5 tabs: Home, Bookings, Calendar, Inbox, Stats
   - Home: KPI cards, today's activity, room status, task checklist
   - Bookings: grouped by status, detail view with quick actions
   - Calendar: weekly grid per room, occupancy bar chart
   - Inbox: unified messages from all channels with AI suggested replies
   - Stats: revenue chart, channel breakdown, room performance, AI insights

---

## Core UX Decisions

1. **No account wall** — Guests book without creating an account. CRM tracks by email for returning guests.
2. **3-tap booking** — Entire flow completes in under 90 seconds (Lodgify avg: 3-5 min)
3. **Mobile-first** — Both guest and manager experiences designed for phone first
4. **Single booking page** — No full website builder. One beautiful, shareable link.
5. **AI-powered messaging** — Chatbot for guest FAQs, AI-suggested replies for manager, auto-translation
6. **WhatsApp-first communication** — Confirmations, check-in codes, review requests all via WhatsApp
7. **Self check-in** — Smart lock integration with auto-generated codes
8. **Transparent pricing** — Flat monthly fee, no hidden booking fees, dynamic pricing included
9. **Real P&L** — Track actual costs (cleaning, commissions, maintenance) per stay, not just revenue
10. **Waitlist for unavailable dates** — Don't lose leads when rooms are full

---

## User Flows

### Guest Booking Flow (Happy Path)
```
START → Landing Page (link/QR/search)
  → Select Dates (check-in/check-out)
  → [Decision: Rooms available?]
    → YES: Browse Available Rooms
    → NO: Suggest Alternative Dates / Waitlist
  → Room Detail (photos, price, amenities)
  → [Decision: Add extras?]
    → YES: Select Extras (breakfast, parking, etc.)
    → NO: Continue
  → Guest Info (name, email, phone — NO account)
  → [Decision: Returning guest?]
    → YES: Auto-fill from CRM
    → NO: Manual entry
  → Order Summary (room + extras + total)
  → Payment (Apple Pay / Google Pay / Card via Stripe)
  → [Decision: Payment successful?]
    → YES: Confirmation Screen → Notifications (WhatsApp + Email) → BOOKED ✅
    → NO: Show Error + Retry with different method
```

### Post-Booking Automated Flow
```
BOOKED → Confirmation (WhatsApp + Email + Add to Calendar)
  → T-3 days: Send Digital Guide (Wi-Fi, rules, local tips)
  → T-1 day: Send Smart Lock Code
  → Check-in day: Self check-in (QR / Code / Smart Lock)
  → During stay: In-app chat, AI concierge, 1-tap maintenance requests
  → Check-out: Automatic checkout + Digital receipt
  → Post-stay: 1-tap WhatsApp review request
  → Loyalty discount + Re-engagement → LOOP 🔄
```

### Manager Flow
```
Setup: Guided setup in 15 min (AI generates descriptions, translates, distributes photos)
  → Pricing: Set rates, dynamic pricing included, sync to OTAs
  → Booking received: Auto-confirm, Stripe payment, push notification
  → Communication: AI templates, chatbot FAQs, unified inbox, auto-translation
  → Check-in prep: Auto cleaning checklist, smart lock codes, room status dashboard
  → During stay: Maintenance tickets, mid-stay feedback, real-time alerts
  → Check-out: Auto invoice with QR, P&L per stay, digital deposit
  → Analytics: Revenue dashboard, channel performance, guest CRM, AI optimization suggestions
```

---

## Technical Architecture (Recommended)

### Stack
- **Frontend:** Next.js 14+ (App Router) with TypeScript
- **Styling:** Tailwind CSS
- **State:** Zustand or React Context (keep it simple)
- **Backend:** Next.js API routes + Supabase (PostgreSQL + Auth + Realtime)
- **Payments:** Stripe (Checkout + Connect for multi-property)
- **Messaging:** WhatsApp Business API (via Twilio or Meta Cloud API)
- **Email:** Resend or SendGrid
- **Smart Locks:** Integration with Nuki, Yale, August APIs
- **AI:** Anthropic Claude API for message generation, translations, concierge
- **OTA Sync:** Channel manager via Rentals United or custom Booking.com/Airbnb APIs
- **Hosting:** Vercel
- **File storage:** Supabase Storage (room photos)
- **Analytics:** PostHog or Plausible (privacy-first)

### Database Schema (Core Tables)
```
properties        — id, name, address, description, photos[], settings
rooms             — id, property_id, name, type, price, max_guests, size, amenities[], photos[]
bookings          — id, room_id, guest_id, check_in, check_out, status, total, paid, extras[], channel, booking_ref
guests            — id, name, email, phone, language, visits_count, last_stay, notes
extras            — id, property_id, name, price, unit, active
messages          — id, booking_id, guest_id, channel, direction, content, ai_suggestion, sent_at
tasks             — id, property_id, type, description, assignee, due_date, status, priority
payments          — id, booking_id, amount, method, stripe_id, status, created_at
expenses          — id, property_id, booking_id?, category, amount, description, date
reviews           — id, booking_id, guest_id, rating, comment, source, created_at
smart_lock_codes  — id, room_id, booking_id, code, valid_from, valid_to, status
```

### API Routes Structure
```
/api/properties/         — CRUD properties
/api/rooms/              — CRUD rooms
/api/bookings/           — Create, update, cancel bookings
/api/bookings/available  — Check availability for date range
/api/guests/             — Guest CRM
/api/payments/           — Stripe webhooks, payment processing
/api/messages/           — Send/receive, AI suggestions
/api/tasks/              — Cleaning, maintenance tasks
/api/analytics/          — Revenue, occupancy, channel stats
/api/smart-lock/         — Generate/revoke codes
/api/webhook/stripe      — Payment confirmations
/api/webhook/whatsapp    — Incoming messages
/api/webhook/ota         — OTA booking sync
```

---

## Implementation Status (as of 2026-04-13)

### Manager Dashboard — COMPLETE
- [x] **Home** — KPI cards (revenue, occupancy, check-ins/outs), today's activity, room status, tasks
- [x] **Bookings** — List with filters/pagination, detail page, quick actions (Confirm/Check In/Check Out), manual new booking, CSV export. Mobile: card-based list
- [x] **Guests** — CRM with search, pagination, CSV export
- [x] **Rooms** — CRUD with photos, toggle active/inactive, detail/edit page
- [x] **Extras** — CRUD with dialog, toggle active
- [x] **Calendar** — Week + month views, interactive cells (click booked → detail, click empty → new booking)
- [x] **Inbox** — Real-time chat via Supabase, AI reply suggestions
- [x] **Stats** — Revenue, occupancy, channels, top rooms from real Supabase data
- [x] **Tasks** — Full CRUD, overdue/today/upcoming sections, priority dots, checkbox completion
- [x] **Settings** — Sub-pages with tab navigation:
  - Property (name, address, check-in/out times, house rules)
  - Team (add/edit/deactivate/delete collaborators with Supabase Auth)
  - Account (language selector, change password)
- [x] **Search** — Global Cmd+K command palette (desktop) + Airbnb-style pill bar with full-screen overlay (mobile)
- [x] **Notifications** — Bell icon with popover (new bookings, messages, check-ins, tasks)
- [x] **i18n** — All pages translated (EN, IT, DE, FR) via React context + localStorage
- [x] **Role-based access** — Manager sees all, collaborator sees only Tasks + Settings
- [x] **Team invite** — Email with credentials via Resend
- [x] **PWA** — manifest.json, service worker, installable on home screen
- [x] **Skeleton loading** — All pages show skeleton placeholders during data fetch
- [x] **Responsive** — Mobile-first with Airbnb-style patterns, bottom tab bar with "More" sheet

### Additional features (session 3)
- [x] **Plan-based feature gating** — Free/Pro/Business with FeatureGate component
- [x] **Digital Guest Guide** — /guide/[bookingId] with Wi-Fi, rules, tips, host contact
- [x] **AI Concierge** — Chatbot on guest guide, property-aware, multilingual
- [x] **Custom Branding** — Logo upload, color picker, tagline in Settings
- [x] **Rooms grid/list toggle** — Search, filters, column sorting
- [x] **Home daily briefing** — Arrivals, departures, quick stats, onboarding checklist
- [x] **Welcome tour** — 4-slide modal for first-time users
- [x] **Inbox quick templates** — 6 pre-configured reply templates
- [x] **Calendar extend/shorten** — Popover with payment confirmation dialog
- [x] **Stats redesign** — KPI cards with deltas, ADR, avg stay, cancellation rate
- [x] **ID document preview** — Thumbnail + full-size dialog in booking detail
- [x] **Bookings List/Calendar toggle** — Integrated week calendar view
- [x] **Signup flow** — /signup → /setup wizard
- [x] **Demo sandbox** — Isolated data per user via /api/demo/create
- [x] **Settings sub-links** — Nested in sidebar navigation
- [x] **Legal pages** — Privacy Policy, Terms of Service, Cookie Policy (GDPR + nFADP)
- [x] **Security** — RLS, auth guards, Zod validation, rate limiting, session client
- [x] **Color system** — Distinct destructive, warmer backgrounds, better status badges

### Session 4 — completed (12-13 April 2026)
- [x] **Supabase production project** — bedly-production (Frankfurt, eu-central-1), env vars on Vercel
- [x] **Stripe Billing** — Subscription Pro/Business, billing portal, webhook lifecycle
- [x] **Password reset flow** — /forgot-password + /reset-password
- [x] **Demo cleanup cron** — Vercel Cron, 3:00 AM UTC
- [x] **Sentry error monitoring** — Client + server + edge
- [x] **88 tests + 92% coverage** — CI/CD pipeline (GitHub Actions)
- [x] **RLS policies complete** — All 12 tables
- [x] **Secret keys regenerated** — Stripe, Resend, Anthropic
- [x] **Geo-based pricing** — CHF for Switzerland, EUR for EU
- [x] **Landing page /partners** — Referral 20%, earnings calculator, form
- [x] **Landing page /services** — Website service, 3 tiers, Stripe payment
- [x] **Marketing components** — Reusable Nav, Footer, FAQ, FadeIn
- [x] **Coming soon page** — Waitlist + email capture
- [x] **Domain bedly.io** — Connected to Vercel (DNS A record)
- [x] **Email domain @bedly.io** — Verified on Resend, all transactional emails migrated
- [x] **Terms acceptance** — Checkbox on signup with timestamp
- [x] **Slack notifications** — Booking, signup, partner, payment, waitlist
- [x] **Cookie consent banner** — CookieBanner component in layout
- [x] **Security: 88/100** — CSP headers, auth middleware, MFA/2FA, audit logging, HTML escaping emails, rate limiting

### Session 5 — completed (13 April 2026)
- [x] **Stripe webhook hardening** — Event logging table, idempotency by event ID, retry with backoff
- [x] **Dynamic property names** — getProperty() helper, no more hardcoded "Casa Galati"
- [x] **Marketing i18n 100%** — All pages fully translated (nav, footer, testimonials, pricing, AI co-host, FAQ, help center)
- [x] **Staging/Production environments** — main → staging.bedly.io, production → bedly.io
- [x] **GitHub ↔ Vercel integration** — Auto-deploy on push
- [x] **Collaboration workflow** — Documented on Notion, branch naming conventions, PR-based workflow

### Session 6 — completed (20 May 2026)
- [x] **Mobile UI audit** — 41 findings across both manager + guest surfaces; 3 Sev1 fixes shipped (HTML `lang` on manager routes, widget locale mixing, missing `<main>` landmarks). Spec + plan in `docs/superpowers/`
- [x] **Archive bookings** — soft-delete with `archived_at` column (migration 083)
- [x] **Widget locale auto-detection (#276)** — replaced 14 IIFE blocks with `useWidgetLocale()` hook backed by 5-step fallback (URL `?lang=` → localStorage → property.default_language → navigator.language → "en")
- [x] **Notification gap-closing (#274, #275)** — task_assigned push to collaborators, check-in/check-out auto-fire from cron, task_completed push to host, guest pre-check-in complete push
- [x] **Architecture map** — `docs/architecture.html` self-contained interactive map (routes, APIs, components, flows); CLAUDE.md updated with maintenance rule
- [x] **AI provider-manager getter bug fixed (#282 — CRITICAL)** — `{ ...result, providerId }` spread silently dropped every prototype getter on AI SDK v6's `DefaultGenerateTextResult` (text, content, finishReason, usage). Every AI feature in prod was returning fallback strings: concierge "I'm sorry…", ai-reply "", ai-generate "", face-match NULL_RESULT, extract-doc all-null. Fix: `Object.assign(result, {...})` mutates instance, keeps prototype chain. Diagnosed via 3 progressive diag PRs (#279/#280/#281 → reverted by #286 after root cause)
- [x] **Didit passive liveness + per-guest shareable links (#283)** — Ali's two-phase guest-doc flow: booker uses main wizard with new StepShare step listing per-guest tokens, companions use `/guest-doc/[token]` mini-wizard with `POST /extract` (file+AI+liveness) → `POST /` (consent confirm). `face_verified = facePass && livenessPass`. Both reviews caught 6 blockers (all fixed before merge): i18n on guest-doc page, Cache-Control on guest-links, STEP_ORDER test, `final:true` manifest gate counting unfilled companions, confirm POST trusting client documentId, re-extract orphan state
- [x] **Open follow-ups from #283 verification** — Issue #284 (Didit null fail-path doesn't distinguish "no selfie" from "API outage", floods manual review on Didit downtime), Issue #285 (booker manifest PATCH still trusts client-supplied documentId — parallel hole to the B5 fix)

### Session 7 — completed (27 May 2026)
- [x] **Multi-property UX refactor** — Spec `docs/superpowers/specs/2026-05-27-multi-property-ux-design.md` + plan `docs/superpowers/plans/2026-05-27-multi-property-ux.md`. Replaces 7 per-page `propertyFilter` Selects with a single sidebar switcher (aggregate-first model). Default scope = "Tutte le proprietà"; cookie-sticky filter; visible ScopeBanner when filtered. New components: `PropertyScopeProvider`+`useScope` (`src/lib/scope/context.tsx`), `PropertyBadge` (`src/components/ui/property-badge.tsx`), `ScopeBanner` (`src/components/manager/ScopeBanner.tsx`). New helpers: `pathMode` (route classifier), `getScopedPropertyIds` (cookie-driven scope), `propertyColor`/`propertyLabel` (deterministic djb2 → 6-color palette). PropertySwitcher adapts via pathMode (aggregate / per-property / hidden). 8 aggregate pages migrated (home, rooms, bookings, calendar, inbox, tasks, stats, guests) + per-property pages verified. Executed via subagent-driven-development (20 tasks, 18 commits, foundations 1-9 → migrations 10-17 → verify+ship 18-20). Lint blocker found mid-flight on test pattern in `context.test.tsx` (react-hooks/immutability on `setScopeRef.current = setScope` outside useRef) → eslint-disable on the specific lines.
- [x] **Promoted main → production 27 May 2026** (`70cde31`, then re-promoted `0dd4a97`) — `bedly.io` previously stuck on `b7542d6` (20 May) for 7 days. Triggered by Andrea pilot bug report: he has 3 properties, couldn't upload photos (multi-property `/api/upload` bug, fixed in `0b2bc7d` but only on staging) nor enter per-property descriptions (multi-property settings UX missing, fixed in this refactor but only on staging). Both unblocked the moment production caught up.
- [x] **Settings IA / UX cleanups during prod testing** — (a) Access code + instructions fields on Check-in section now hide when `checkin_type=concierge` (`10acfd7`), (b) "Finestra di prenotazione" moved from Check-in to Operativo (it's a booking-time policy, not an arrival mechanism) (`10acfd7`), (c) Alloggiati Web + ROS 1000 "Verifica connessione" buttons now always visible (disabled until creds filled + hint), not hidden until username typed (`26b7e4c`), (d) PropertyBadge `inline-flex` stretch fix when parent is `flex-col` — added `w-fit self-start` (`160b36a`), (e) Card vertical rhythm unified via `gap-2` on parent instead of 5× `mt-*` per child (`70cde31`).
- [x] **Save-pattern unification series** — Extracted `useDirtyForm` hook (`src/lib/hooks/use-dirty-form.ts`) with built-in `beforeunload` warning + reusable `StickySaveBar` component (`src/components/manager/StickySaveBar.tsx`). Applied to: Property Settings + Notifications (sticky bar + dirty + beforeunload, commit `75584b2`); Team + Extras + Tasks + Seasonal Rates modals (modal Save disabled-until-dirty + close-with-dirty guard, commits `887f0f6` `4a130de` `a3c7fc5` `8c04a6e`); RoomForm (10 inputs converted from uncontrolled to controlled state + StickySaveBar + Cancel-with-dirty, `0464dea`); Account email-change sub-form (`0dd4a97`). Account intentionally has NO global sticky bar — MFA is atomic actions, Locale is immediate switcher; inline doc comment in code prevents future contributors from "fixing" the inconsistency. Pattern taxonomy: A = batch-edit (sticky bar), B = modal CRUD (modal Save + close-guard), C = immediate (no save UI). Apply per action-type, never force C into A.

### Session 9 — completed (4 June 2026)
- [x] **Epic #216 closed — compliance-gated access-code release** — `releaseAccessCodeIfReady` now HARD-GATES on compliance submission success before stamping `access_info_sent_at`. For properties with Alloggiati Web or ROS 1000 configured, the SOAP submission is attempted first; on failure the code is not released, the host is alerted (deduped via new `bookings.compliance_alert_sent_at` column, migration 092), and the hourly `access-info-send` cron retries automatically. Properties with no provider configured release on manifest-completeness only (unchanged behaviour).
- [x] **Manual host override** — `POST /api/manager/bookings/[id]/release-access` (ownership-checked, requires `reason`, writes to `audit_logs` + a `compliance_submissions` row with `authority=manual_override, success=true`). Only succeeds if underlying release call succeeds.
- [x] **Per-authority observability** — `GET /api/manager/bookings/[id]/compliance` returns submission status + protocol_number per authority. `CompliancePanel` component (`src/components/manager/CompliancePanel.tsx`) surfaces this in the booking detail page.
- [x] **Dry-run** — `POST /api/manager/bookings/[id]/compliance-test` calls Alloggiati Web `Test` SOAP operation (validates data without registering). ROS 1000 has no test operation — the endpoint performs credential-only validation.
- [x] **Migrations** — 092 (`bookings.compliance_alert_sent_at`), 093 (`compliance_submissions.authority` adds `manual_override` to enum), 094 (drops `manifest_strict` column — no longer needed; provider-presence is the gate).
- [x] **`manifest_strict` removed** — the column is dropped (migration 094); the pilot-phase workaround (`manifest_strict=true` on 7 properties) is superseded by the real compliance gate.
- [x] **Per-unit access codes (#215)** — Settings → Check-in now has `AccessCodesSection` (`src/components/manager/AccessCodesSection.tsx`) with a shared/per-apartment toggle. Reuses the existing `room.access_info` override column (no migration). New endpoint `POST /api/manager/property-access-codes` (ownership-checked) is the single writer of `access_info` on rooms; the property-level PUT no longer writes it. Release logic unchanged: `room.access_info ?? property.access_info`. Origin: pilot host with a second apartment/keybox.
- [x] **Check-in instruction photos** — `access_info.photos` (up to 3 URLs) stored alongside the existing text/code fields; no migration (jsonb column already exists). Upload via `POST /api/manager/checkin-photo` (ownership-checked; SVG/GIF blocked, HEIC accepted, 5 MB cap; returns Supabase Storage public URL). Persisted by the existing single-writer `property-access-codes` endpoint. Rendered post-processed in the `access_info_release` email (escaped URLs, HTML img tags) and in the stay portal (gated on access release). Scoped per-apartment where codes are per-apartment. Origin: pilot host Nadia.
- [x] **Alloggiati Web SOAP client fixed** — the client was written without the WSDL and never authenticated against the real Questura WS. Three structural bugs fixed: (1) `GenerateToken(Utente, Password, WsKey)` — added the **WsKey** (migration 095 `alloggiati_ws_key` + a "Chiave Web Service" settings field; the host generates it in the Alloggiati portal under Gestione Certificati); the returned value is the session **token**. (2) `Test`/`Send(Utente, token, ElencoSchedine)` — token is a separate param, was wrongly passed as `<Utente>`. (3) Payload is an `ElencoSchedine` string array (one schedina per guest, split from `generateAlloggiatiTxt`), not a base64 `Content` blob. Raw Alloggiati errors are surfaced to "Verifica connessione" for live validation (no WSDL → SOAP method/namespace/response names are best-effort, tuned against the live endpoint). `requiredProviders` now gates Alloggiati on user+password+ws_key. Alloggiati only — ROS 1000 untouched (and Nadia is Lombardy, no ROS). Origin: pilot host Nadia's "Verifica connessione" failure.
- [x] **ROS 1000 auto-submit removed → assisted export** — the regional tourist-flow register (Ross1000 / ex Turismo5) is accessed by hosts via **SPID/CIE** (personal digital identity); there is no server-to-server credential, so machine submission is impossible (only the Region's ARPA OAuth2/OIDC accreditation track could, out of scope). The old `ros1000-api.ts` `Login`/`InviaSchedula` SOAP client never matched reality. Replaced with an **assisted export**: `GET /api/manager/bookings/[id]/ros1000-export` returns a per-booking tracciato `.txt` (reuses `generateAlloggiatiTxt`); the host downloads it from a "Scarica file ROS 1000" button on `CompliancePanel` and uploads it to their region's portal after SPID login (works region-agnostically). Extracted shared `loadComplianceBooking` (`src/lib/compliance/booking-data.ts`) used by both the Alloggiati submit and the export. Removed: `ros1000-api.ts`, `/api/settings/ros1000/test`, the ROS settings credentials section, and `"ros1000"` from `Provider`/`requiredProviders`/the release-access gate — Alloggiati Web is now the only automated channel; ROS never gates the access-code release. The `ros1000_*` DB columns are deprecated (kept, not dropped). Origin: discovered while preparing to test ROS for pilot host Nadia. Spec/plan in `docs/superpowers/`.
- [x] **Stay-terms acceptance replaces rental-contract PDF** — the auto-generated 'contratto di locazione' PDF (legally inaccurate: a B&B is a hospitality service, not a *locazione*) is replaced by an in-flow, mandatory 'Termini del soggiorno' checkbox in the direct booking widget (`ReviewStep`). Pay button gated until ticked; acceptance recorded server-side in `submitBooking` (single path for all widget pay methods) as a `rental_agreements` row (`status=accepted, accepted_method=widget, template_snapshot` + IP/UA; `pdf_url` deprecated, no migration). New pure `composeStayTerms()` (`src/lib/agreements/compose-terms.ts`) builds localized text (standard clauses + house rules + cancellation, host-overridable via `settings.agreement_template`) for both the widget display and the snapshot. Manager `AgreementCard` is now read-only (accepted date + IP + 'Vedi testo'). Removed: `generate-pdf.ts`, `DEFAULT_TEMPLATES`, `POST /api/agreements`, `/api/agreements/download`, `/api/agreements/accept`, the Stripe-webhook agreement block, the confirmation-email PDF attachment. Marketing bullet reframed to 'Accettazione digitale regole & termini' and moved to all plans (Free incl.). Spec/plan in `docs/superpowers/`.
- [x] **Self-service account deletion (GDPR)** — `POST /api/account/delete` (OTP-verified re-auth, no passwords in auth-v2) lets a host delete their account. Adaptive: Branch A (no fiscal/compliance data) hard-deletes the owner's properties (cascade); Branch B (has payments/compliance_submissions/booking_guests/accepted rental_agreements) archives properties (`archived_at`, migration 096) + scrubs host PII (`hostPhone`/`emergencyContact`) + nulls `stripe_connect_account_id`, keeping the legally-required records. Both cancel Stripe subscriptions (best-effort), delete collaborators' auth users, then the owner last; audit row written first. UI: destructive section + OTP/confirm-word dialog in Settings → Account → sign out → public `/account-deleted`. Helper `src/lib/account/delete-account.ts` (`hasRetainedData` + `deleteAccount`). (Confirmation later simplified from OTP to "type your account email" — no code email.)
- [x] **Manager dashboard DS tokenization + a11y pass** — (1) OTA channel brand colors moved out of hardcoded `bg-[#FF5A5F]` etc. into `--ota-*` CSS vars (`ds-tokens.css`, Bedly-owned/not-synced) + a typed `src/lib/channels.ts` (`channelMeta`) consumed by Stats. (2) **A1** dropped `text-muted-foreground/60` on the only readable-text instance (Sidebar section label — was ~1.9:1, failed WCAG AA); decorative icon/dot/border opacities left. (3) **A2** aria-labels on 13 icon-only manager buttons (view toggles, week nav, AI controls, etc.), reusing existing keys where possible. (4) **A3** colorblind-safe room status on home (available=hollow ring, occupied=solid, cleaning=bullseye — distinguishable in grayscale, legend updated). (5) **V1** primary-pink usage discipline: one pink `variant=default` per view, demoted 4 co-visible secondary CTAs to outline/secondary; rule documented in "Key DS Rules". DS boundary respected: nothing in synced `src/components/ui/*` was edited (those changes must go upstream to agency-ds-v2 + re-sync). Spec/plan in `docs/superpowers/`.
- [x] **Unified list-page toolbar + responsive list** — two new APP-LEVEL manager compositions (built from DS primitives, NOT in synced `src/components/ui/*`): `ListPageToolbar` (`src/components/manager/ListPageToolbar.tsx` — search · filters · view-toggle · primary action; on mobile filters collapse into a "Filtri" bottom-sheet with an active-count badge) and `ResponsiveList` (`src/components/manager/ResponsiveList.tsx` — desktop table / mobile cards from the same column defs + `renderCard`). Migrated the 4 list pages' filter rows to the toolbar: **Guests** adopts both (gains real mobile cards); **Bookings** (status Tabs→Select in the toolbar, body re-rendered off the status state; table/mobile/bulk/pagination/calendar untouched), **Rooms** (search + type/status Selects + grid/list toggle), **Tasks** (show-completed → toolbar; grouped body kept). Consistent filter UX everywhere; one pink primary per view preserved. Spec/plan in `docs/superpowers/`.
- [x] **Mobile calendar + inbox layout fix** — the cramped mobile week-grid (`grid-cols-[70px_repeat(7,1fr)]` at 390px) is gated to desktop (`hidden lg:block`); on phones the calendar now shows two native views via a toggle: `AgendaView` (default — bookings grouped by day, each tagged Arrivo/Partenza/In-corso) and `DayView` (day switcher → per-room occupancy), both in `src/components/manager/calendar/*`, consuming the page's existing rooms/bookings/blocks (no new API). Toggle persisted in `localStorage["calendar_mobile_view"]`. Inbox split layout de-hardcoded: the brittle `top-[73px] bottom-[73px]` offsets replaced by `--manager-header-h`/`--manager-bottombar-h` CSS vars declared once in the manager layout (inbox is full-bleed `fixed`, can't be a flex child of the width-capped `main`). Spec/plan in `docs/superpowers/`.

### Session 8 — completed (28 May – 2 June 2026)
- [x] **Didit auth fix shipped (#293)** — Ali's PR replacing the broken OAuth2 client-credentials flow with the actual `x-api-key` Verification API. Three independent bugs were fixed (wrong auth, wrong endpoints, wrong request format + response shape). Old env vars `DIDIT_CLIENT_ID`/`SECRET` → single `DIDIT_API_KEY`. Code review caught CI lint blocker (`StepDiditVerify.tsx` setState-in-effect) + branch hygiene issue + 4 non-blocking concerns. Merged `8770afb` after Ali fixed lint + cleaned up hosted-session files. E2E on staging via `/guest-doc/[token]/extract`: liveness 91/100 Approved, face-match 92/100 Approved, `face_verified=true`. **Definitive proof Didit pipeline works.**
- [x] **Wizard #294 redesign merged** (`f099749`) — VideoSelfieCapture (3-sec MediaRecorder + JPEG frame extraction), new Step5Save (uploads docs+video to Storage), StepShare WhatsApp share, email CTA fix (`/stay/{id}/check-in` instead of portal home), docType selector on `/guest-doc/[token]`. Plus axios CVE bump (`32b58e8`) — GHSA-pjwm-pj3p-43mv + GHSA-35jp-ww65-95wh, override pinned `>=1.16.0`.
- [x] **save-docs MIME codec strip** (`d7d1ec6`) — first prod test of new wizard hit 500 on Step5Save. Root cause: MediaRecorder produces `video/webm;codecs=vp9`, exact-matched against bucket allowlist `video/webm` plain → policy rejection. Fix: `bareMime()` strips `;codecs=...` before Content-Type. Also added proper `MIME_TO_EXT` map (heic/heif/webp/mp4).
- [x] **Bucket allowlist widened** (staging + prod via SQL) — `documents` bucket originally accepted `application/pdf, image/jpeg, image/png, image/webp` only. Added `image/heic, image/heif, video/webm, video/mp4`. Raised `file_size_limit` from 10MB to 30MB. Affected anyone uploading iPhone HEIC photos as docs OR any selfie video.
- [x] **Race condition fix #299** (`662f125`) — my multi-property scope refactor introduced a race: `setScope` POSTs to `/api/properties/switch` to set the cookie, but client `useEffect` re-fetches fired before the cookie propagated to the next server request → wrong-property data leak. Ali's fix: pass `?property_id=` explicitly on scope-sensitive client fetches; API uses explicit param when in user's owned set, falls back to cookie. **Migration 085**: adds `team_members.property_ids uuid[]` (NULL = legacy all-access) — foundation for per-property collaborator scope. Applied to staging + production proactively.
- [x] **AI seasonal pricing #300** (`f610723`) — Business-plan feature: AI panel on SeasonalPricing modal calls Claude with 12-month occupancy data → 3-5 seasonal rate suggestions → host clicks "Apply" to pre-fill the CRUD dialog. Server gate via `requireFeature("ai_dynamic_pricing")`. My review fixes pushed as `eeb8b11`: missing client-side `<UpgradeBadge>` + corrupted DE/FR diacritics (`Vorschlage` → `Vorschläge`, `Suggerer` → `Suggérer`, `donnees` → `données`, `necessitent` → `nécessitent`).
- [x] **#296 — release-blocker filed + diagnosed** — stay-portal wizard never persists Didit `face_verified` on `booking_guests`. Root cause: `check-in/page.tsx:75` initializes `guests=[emptyGuest()]` with no id → Step1bSelfie passes `guestId=undefined` → `extract-doc:237` `if (guestId)` block never runs → face/liveness data silently dropped. Found via DB-persisted `_diag` field after Vercel logs collapsed `console.warn` per request. PR #297 (Ali, Option A: thread scores through wizard state → persist in manifest PATCH) is correct but stuck on branch-surgery same `fix/didit-correct-api` reuse pattern as #293/#294. **Blocks promote.**
- [x] **#298 notifications PR — Sev-1 fix pushed** (`70b8fc5` on Ali's branch) — payments realtime guard at `NotificationBell.tsx:253-256` read `notifications.some(...)` inside a callback whose effect deps are `[roomIds]` only → closure captured initial empty array forever → cross-tenant noise guard was a silent no-op. Added `notificationsRef` + sync effect. Same push also replaced hardcoded English on `PushPermissionPrompt.tsx` with existing `notifications.push.descOff/enable` i18n keys. Branch surgery still pending from Ali (reused-branch pattern).
- [x] **#295 save-docs hardening shipped** (`1c65271`) — closes my own follow-up issue from PR #294 review. 4 gaps fixed: per-field size caps (5MB image / 30MB video → clean 413), MIME allowlist mirror of bucket policy (415 at route boundary), already-shipped MIME→ext map, multi-guest row selection via `?guestId=` param (StepShare flow can pin each companion's docs to their own row instead of clobbering the booker's via "most-recent" selection).
- [x] **AI pricing hardening** (`eab762b` + `a16f84d`) — non-blocking follow-ups from #300 review: Zod schema for `parseSuggestions` output (replaces ad-hoc String/Number coercions, rejects unexpected field types), `roomName` fenced as `<room_name>...</room_name>` in Claude prompt (defense against host-controlled prompt injection on their own room name), route-level try/catch returning clean 503 JSON on AI provider outage instead of Next's default HTML 500.

### Session 10 — completed (5 June 2026)
- [x] **Unit inventory (#unit-inventory)** — spec `docs/superpowers/specs/2026-06-05-unit-inventory-design.md`, plan `docs/superpowers/plans/2026-06-05-unit-inventory.md`. Adds first-class "unit" kind alongside "room" so boutique properties (separate apartments, chalets) show unit-appropriate labels everywhere.
- [x] **Migration 097** — `rooms.unit_kind` ('room'|'unit', default 'room') + `rooms.bathrooms` integer; backfilled from `properties.booking_model` ('rooms_only' → 'room', anything else → 'unit'). Applied to staging; production pending at promote. `properties.booking_model` DEPRECATED in place (no code reads/writes it; kept like `ros1000_*` columns — not dropped).
- [x] **Unit-lexicon module** (`src/lib/i18n/unit-lexicon.ts`) — pure fns `deriveUnitTerm`, `getUnitForms`, `unitParams`, `DEFAULT_UNIT_KIND`. `useUnitLexicon` hook (`src/lib/i18n/use-unit-lexicon.ts`) is the manager-side entry point (scope-aware, reads unit_kind from rooms via PropertyScopeProvider).
- [x] **`t()` params interpolation** — translation helper extended to accept a `params` record for `{{key}}` substitution; used throughout the lexicon system.
- [x] **Manager UI lexicon-dynamic** — nav, rooms page, and ~40 translation keys swap between "camera/stanza" and "unità/appartamento" based on property inventory mix. Kind badge shown on room cards in mixed inventories.
- [x] **RoomForm kind-adaptive** — unit kind selector (room | unit), bedrooms + bathrooms fields shown/required for units; `src/app/manager/rooms/` updated.
- [x] **Setup wizard V2→V3** — `setupSchemaV3` uses a flat `units[]` array (one schema for rooms and apartments alike). `EntireUnitForm` component deleted. Booking-model toggle removed from wizard UI.
- [x] **`GET /api/properties` un-gated** — was multi_property-plan only; now returns for all authenticated users. `/api/property/public` enriched with `property_type` derived from unit inventory.
- [x] **Widget unit-aware** — unit card metadata shows guests · bedrooms · bathrooms · sqm; labels driven by pure lexicon fns (no hook dependency in widget layer); localized kind badge.
- [x] **Hub + `/h/[handle]` aggregate from unit data** — property hub pages derive type labels from room `unit_kind` instead of the deprecated `booking_model`.
- [x] **Compliance mode (auto/manual Questura registration)** — spec `docs/superpowers/specs/2026-06-05-compliance-mode-design.md`, plan `docs/superpowers/plans/2026-06-05-compliance-mode.md`. Origin: pilot host asked to choose whether Bedly registers guests with the Questura. **Migration 098** `properties.compliance_mode` ('auto'|'manual', default 'manual'; backfill: cred-complete properties → 'auto' — preserves prior implicit behaviour; applied to staging, production pending at promote). `requiredProviders()` returns [] in manual mode (gate off; fail-safe: unknown values → credentials-driven); new `hasCompleteAlloggiatiCreds` helper. `PUT /api/property` accepts the mode with a server guard (auto requires effective creds, incoming ∪ stored). Settings → Alloggiati card: RadioGroup auto/manual (auto disabled until creds) + art. 109 TULPS disclaimer (4 langs). CompliancePanel: manual-mode notice + "Scarica file Alloggiati (.txt)" reusing `ros1000-export?label=alloggiati` (same tracciato — spec's new-endpoint idea dropped as redundant). Compliance GET returns `compliance_mode`; pending=false in manual mode. Built via subagent-driven-development in worktree (7 commits, two-stage review per task).
- [x] **OTA check-in automation spec'd (not yet implemented)** — spec `docs/superpowers/specs/2026-06-05-ota-checkin-automation-design.md`. Origin: Nadja asked to use Bedly's automated check-in for Booking.com reservations. Key insights: check-in pipeline is already channel-agnostic; Booking relay email (`xxx@mguest.booking.com`) reaches the guest. Phase 0 (no code): validate relay deliverability with a real Nadja booking entered manually. Then: iCal block → guided booking conversion (notification + pre-filled form), cancellation detection (2-sync rule, manual confirm). Compliance-mode feature was prioritized first because it also unblocks OTA hosts without Alloggiati SOAP creds.

### Session 11 — completed (30 June 2026)
- [x] **Shipped 4 PRs to prod** — #331 (security wave-2: 5 review-blockers incl. guest-chat HMAC token threading C-1, GDPR-erase storage deletion, iCal SSRF/HTTPS, `alloggiati_ws_key` strip H-8, gift-code rollback; unified `escapePostgrestPattern`), #337 (perf: stats/translate parallelization, `React.cache()` request-dedup, lazy WelcomeTour/SeasonalPricing, i18n/plans memoization), #333 (GBP Phase 0: reviews external-source — direct `property_id`, Google reviewer fields, source filter, GBP privacy disclosure ×4 locales), #338 (perf follow-ups: concierge query consolidation, cron N+1 batching, `next/image`, link prefetch). Migrations renumbered to avoid collision (092/093→103/104, 094/095→105/106; #333 kept 102). Applied 102–106 to staging + production; promoted main→production (PRs #340, #342).
- [x] **🔴 Prod incident found + fixed — `plan` column resolution (the #331 M-14 trap)** — `getPlanForProperty`/`requireFeature`/`requireLimitForProperty` resolve `data.plan ?? settings.plan ?? 'free'`. But `properties.plan` is **`NOT NULL DEFAULT 'free'`** (migration 013), so it is **never NULL** → the `?? settings.plan` fallback is **dead code**. Any property whose paid tier lived only in `settings.plan` (legacy rows) silently resolved to **free** → 10 bookings/month cap + feature gates. **17 of 29 prod properties were downgraded** the moment #331 promoted. Surfaced while diagnosing why **every `[mobile]` e2e booking spec** failed at the confirmation step: the shared regression-museum property exhausted free's 10-booking cap (desktop runs first → mobile gets 429s → never reaches "Booking Confirmed!"). Mitigated immediately with an idempotent backfill (`plan ← settings.plan`) on prod + staging (0 victims remain), then PR #341: **migration 107** (tracked backfill), `e2e/fixtures/seed.sql` syncs the column from `settings.plan` (fixes mobile e2e at root), and corrected the misleading M-14 comments. **e2e green (desktop + mobile) for the first time since the regression.**
  - **LESSON / RULE:** the **`plan` column is authoritative** (Stripe webhook + gift redemption write it on every change). The `?? settings.plan` term is a no-op — **never rely on it** to rescue a paid plan stored only in `settings.plan`. Any new plan-write MUST set the column. When adding "prefer column X over a legacy field" logic, check the column's DEFAULT: a `NOT NULL DEFAULT` makes a nullish-coalescing fallback dead.
- [x] **e2e infra fixed (by Giuseppe, same day)** — `seed.sql` grants `public` schema (tables + sequences + functions) to anon/authenticated/service_role + Supabase CLI pinned; this unblocked e2e which had been fully red since ~10 June (permission-denied on `demo_access_codes`, `stripe_webhook_logs`, `submit_booking`).

### Session 12 — completed (5–7 July 2026)
- [x] **Revenue model: base + per-unit pricing** — spec `docs/superpowers/specs/2026-07-01-revenue-model-design.md`. The flat model (Pro €49 / Business €149; catalog actually charges €59/€179 — a launch-time reconciliation item) under-captures value from larger hosts. New model: **€19 base (first property) + €10/additional property + €8/room-unit**, monthly; annual = ×10 (~17% off); same numbers in **CHF**; **Enterprise above 5 properties OR 30 units**. Pro = everything included (no feature paywall); `business` retained legacy-only. Phase 1 pure `computePrice`/`REVENUE_MODEL` module (`src/lib/plans/revenue-model.ts`, PR #447). "Zero commissions" positioning kept (`application_fee_amount` stays null).
- [x] **Pricing preview (#451)** — internal **noindex** route `/pricing-preview` + `PricingPreview.tsx` (self-contained 4-locale) + `PriceEstimator.tsx` (property/unit steppers → live `computePrice`, monthly⇄annual toggle, Enterprise CTA above the ceiling), built from DS primitives (single `<main>` landmark). Validates the model visually BEFORE billing honours it; live `/pricing` (still flat) untouched. Spec `docs/superpowers/specs/2026-07-04-pricing-page-preview-design.md`. UI fixes: estimator breakdown follows the monthly/annual toggle (×10 in annual so it reconciles to the headline); "Most popular" badge no longer overlaps the Pro card title (pt-8 on all cards + badge `-top-3`). **#456**: dropped Italy-specific `(Alloggiati)` from the comparison table → generic "compliance" ×4 locales (Alloggiati is IT-only; wrong on a pan-EU page).
- [x] **Per-unit billing engine — DORMANT (#455)** — spec `2026-07-05-per-unit-billing-engine-design.md`, plan `2026-07-05-per-unit-billing-engine.md`. Full Stripe **quantity-based** engine, **additive + flag-gated** so prod is **byte-for-byte identical until go-live**. Two levers: env `NEW_BILLING_ENABLED` (default off, gates the new-model checkout) + **migration 119** `properties.billing_model` ('legacy'|'per_unit', default 'legacy', CHECK-constrained) — a property is billed under the new engine only when `per_unit`. Also `properties.price_locked_until` (grandfathering marker, populated at launch). Built via **subagent-driven-development** (10 TDD tasks, fresh implementer + controller review per task, adversarial final review = **SHIP**; 1167/1167 tests green). Pieces: `composeSubscriptionItems` (pure, mirrors computePrice); `findOrCreatePerUnitPrices` (3 recurring Stripe Prices, idempotent, ×10 annual, CHF); **`effectivePlanConfig(plan, billingModel)`** — per_unit Pro = full (business) feature set + 5-property/30-unit limits, every other pair returns today's static config (**the dormancy hinge**); server resolvers (`server.ts`) + client `context.tsx` consult `billing_model` via effectivePlanConfig; flag-gated per-unit checkout branch in `subscribe/route.ts` (stamps `billing_model:'per_unit'` metadata); webhook persists `billing_model` (default 'legacy'); `syncSubscriptionQuantity` (proration on CRUD; **interval/currency derived from the existing sub, never defaulted** — final-review catch: defaulting would convert annual/CHF subscribers on activation & defeat grandfathering); confirm-cost quote endpoint + `AddUnitConfirm` dialog. **Caller wiring of sync, grandfathering execution, and the flag flip are deferred to launch.**
- [x] **`billing_model` follows the `plan`-column authority pattern** — NOT NULL DEFAULT 'legacy', resolved via `?? 'legacy'` (Session 11 lesson); nothing relies on `settings.billing_model` to rescue state.
- [x] **Promoted main → production 7 July 2026** — parity-checked (prod was current through migration 118); **migration 119 applied to prod first**, both columns + CHECK verified. Dormancy verified post-promote: **29/29 properties `legacy`**, nothing activated. `/pricing-preview` stays behind coming-soon on prod (internal/noindex); public `/pricing` unchanged.
- [x] **Branch housekeeping** — pruned local branches **~80 → 3** (main, production, feat/gbp-phase0). Deleted 78 verified-safe: `git branch --merged` into main/production, PR-MERGED state, and per-branch file-signature/patch-id checks for the stale "reused-branch" snapshots (#294/#298/#213 pre-merge copies — content confirmed in main). Remote-tracking refs pruned.

### Pilot Phase — May 2026 (3 hosts onboarded: Nadia, Andrea, Oscar)
**Target launch:** 1 June 2026 (public). Pilot is private — bedly.io marketing site stays behind coming-soon until pilot validates.

**Pilot infra status (as of 2026-05-21)**
- ✅ Per-host Slack routing live in prod (`#pilot-nadia`, `#pilot-andrea`, `#pilot-oscar`); registry in `src/lib/pilot-hosts.ts`, env vars on Vercel
- ✅ Sentry SDK serverside fixed via `src/instrumentation.ts` (was silently dead — discovered + fixed during smoke test)
- ✅ PR #213 Phase 1 Automated Check-in shipped to prod (`7ace4d3`); migrations 073+074 applied to staging+production
- ✅ E2E smoke test on prod cron→portal validated (DB+curl); UI save validated after 4 cascading bug fixes (`c469b09`, `0997bc8`, `ed90b0b`)
- ✅ Production on `b7542d6` (20 May promote) — includes AI provider-manager fix (#282) + Didit liveness + per-guest links (#283). Wizard is inert on prod (all 7 properties `checkin_type=concierge`) but ready for pilot toggle
- ✅ `manifest_strict` column removed (migration 094, Session 9) — compliance gate supersedes this workaround; all 7 pilot properties now governed by the Alloggiati/ROS submission gate.
- ⚠️ DIDIT_CLIENT_ID + DIDIT_CLIENT_SECRET still need to be set on Vercel (Preview + Production) before liveness is functional — currently soft-fails to "review" everywhere, which combined with `manifest_strict=true` floods host review queue (issue #284)
- 🟡 Open issues: #215 (per-room access_info for boutique hotels), #284 (Didit null vs outage), #285 (booker manifest documentId trust) — #216 closed (Session 9)

#### 🔴 Pre-pilot blockers (must close by Friday 2 May)
- [ ] **PR #91 audit fixes merged** to `main` (approved 29/04, awaiting Ali)
- [ ] **Migrations 035–038 applied** to production Supabase (post-merge)
- [ ] **PR B extracted** from `feat/setup-v2-native-be` → clean PR with `4d493a4` (Direct Charges + Stage 1 OTA + multi-property only)
- [ ] **DNS: rimuovere record AAAA** su Hostpoint (IPv6 vecchio blocca SSL)
- [ ] **Rigenerare Slack webhook** — URL esposto in conversazione
- [ ] **Smoke test E2E** su staging con Stripe sandbox (booking → Direct Charges → Connected Account; partial refund; dispute replay; idempotency replay)
- [x] **Sentry alerting → Slack per-host routing** — `/api/sentry/webhook` reads `owner_id`/`property_id` tags and routes to `#pilot-nadia`, `#pilot-andrea`, `#pilot-oscar` (registry: `src/lib/pilot-hosts.ts`). Needs `SLACK_WEBHOOK_PILOT_NADIA|ANDREA|OSCAR` on Vercel + `setHostContext()` calls in host-scoped routes (booking POST done; extend to other routes incrementally).
- [ ] **Onboarding deck pronto** (Notion page already exists)
- [ ] **1-pager cedolare secca** preparato per la onboarding call

#### 🟡 During-pilot work
- [ ] Stage 2 Channel Manager — Channex partnership outreach + integration (target ship mid-May)
- [ ] Brand centralization (#90) — env-driven `BRAND` const in `src/lib/brand.ts`
- [ ] Issue #84 verified in smoke test (bookings list render bug — likely fixed by audit work)
- [ ] Issue #85 — adults/children dropdown in manual booking form

#### 🟢 Post-pilot, pre-launch (last week of May)
- [ ] Trademark resolution — BedlyGo conflict assessment (see Notion brand doc)
- [ ] **Foto fondatore** — sostituire placeholder Unsplash con foto reale
- [ ] **Screenshot reali** per "How it works" (setup, widget, payment)
- [ ] **Rimuovere redirect coming-soon** — il `/` mostra la landing page
- [ ] **Test end-to-end su production**
- [ ] **Legal review by lawyer** — CH + EU tech/privacy
- [ ] Audit follow-ups: #92 (RPC promotion), #93 (webhook handler tests)

### Scope CUT pre-launch (deferred to post-launch)
Decision 28 April 2026 — Enterprise/Pro+ feature track on hold:
- Smart Lock (Nuki) — issue closed
- WhatsApp Business — issue closed
- REST API access — issue closed
- White Label — issue closed
- SAML SSO — issue closed
- Dynamic pricing — out
- AI Assistant Phase 2 (write actions) — issue closed
- Onboarding agent verify — issue closed

### Remaining — Post-Launch (June+)
- [ ] Tradurre /partners e /services in IT, DE, FR
- [ ] Tradurre Privacy e Terms in IT e DE
- [ ] Penetration test (sicurezza esterno)
- [ ] Playwright E2E test (booking flow)
- [ ] Canali Slack separati (bookings, signups, errors, partners)
- [ ] ImprovMX forwarding (hello@, support@, privacy@, legal@ → gmail)
- [ ] Dark mode toggle
- [ ] Alloggiati Web (reporting ospiti Italia)
- [ ] OTA channel sync — direct OTA APIs (Booking.com Connectivity Partner, Airbnb Software Partner)
- [ ] Native mobile app (React Native/Expo)
- [ ] P&L analytics with expenses
- [ ] Channel Manager Stage 2 if not yet shipped during pilot

### Issue board — current state (updated 29 April 2026)

**Open: ~10 issues** (was 30 before triage on 29/04)

Active work:
- `audit` follow-ups (#90, #92, #93) — brand insurance + RPC + tests
- `pilot blockers` (#86, #87, #88, #89) — Stage 1 OTA, mostly already shipped in commit `4d493a4`
- demo bug to verify in smoke test (#84)
- minor enhancement (#85)
- ops migration follow-up (#70)
- BE follow-ups inherited from QA pass (#60, #62)

Audit fixes #75–#83 are awaiting PR #91 merge and will close automatically.

---

## Design System

Uses **agency-ds-v2** with Airbnb theme (`data-theme="airbnb"`).
All values via CSS custom properties — no hardcoded colors/radius/spacing.

### Theme: Airbnb
- **Primary:** Rausch pink `349 100% 44%` (WCAG AA 5.0 contrast)
- **Font:** DM Sans
- **Radius:** pill buttons (`--radius-button: 9999px`), rounded cards (`--radius-xl`)
- **Spacing:** spacious variant (`--card-padding: 2rem`, `--button-h-default: 3rem`)

### DS Components (44 total)
Synced from `agency-ds-v2` via `scripts/sync-ds.sh`.
All UI must use components from `src/components/ui/*` — no custom alternatives.

### Key DS Rules
1. **Mandatory DS usage** — every UI element must use a DS component
2. **No hardcoded values** — all colors, radius, spacing via CSS variables/tokens
3. **Alert + Toast for states** — use Alert (destructive/success/warning/info) and Sonner toast() for feedback
4. **Consistency** — same patterns everywhere (same component for same purpose)
5. **One primary per view** — exactly one pink `Button variant="default"` (the main action) per screen; secondary actions use `outline`/`secondary`/`ghost`. Never demote/restyle `destructive`.

---

## Key Files & Structure
- `CLAUDE.md` — This file (project context)
- `src/app/manager/` — Dashboard pages (home, bookings, guests, rooms, extras, calendar, inbox, stats, tasks, settings)
- `src/components/ui/` — DS components (synced from agency-ds-v2)
- `src/components/manager/` — Manager-specific components (Sidebar, BottomTabBar, NotificationBell, GlobalSearch, etc.)
- `src/lib/i18n/` — Translations (translations.ts) + React context (context.tsx)
- `src/lib/supabase/` — Supabase clients (server.ts, admin.ts)
- `src/lib/hooks/` — Custom hooks (useUserRole.ts)
- `src/lib/email/` — Email templates (booking-confirmation, team-invite, verification-link)
- `src/styles/ds-tokens.css` — Theme tokens with Airbnb overrides
- `scripts/sync-ds.sh` — Pull DS components from agency-ds-v2
- `supabase/migrations/` — 11 migration files (schema, guest_documents, messages, team_members, RLS, audit_logs, partners, website_orders, waitlist, stripe_webhook_logs)
- `public/manifest.json` — PWA manifest
- `public/sw.js` — Service worker
- `docs/architecture.html` — Interactive architecture map (routes, APIs, components, flows). **Keep this file updated** whenever you ship: a new page route, a new `/api/*` endpoint, a new cron, a new Supabase table or major schema change, or a meaningful new component family. Open it locally to verify the rendered output before committing. The file is self-contained HTML (no build step) — edit the inline JSON node arrays + connection edges + any inline copy that references the change. When in doubt, ask the user to confirm the new entry's position in the layered overview.
- FigJam board: https://www.figma.com/file/9F2rmTDshAUi6jESI4C6sn/Booking-system

## Database Tables
```
properties, rooms, guests, bookings, extras, payments, tasks, expenses,
messages, guest_documents, reviews, smart_lock_codes, team_members,
stripe_webhook_logs, website_orders, waitlist, partners, audit_logs
```

---

## Database migrations — conventions & process

Migrations live in `supabase/migrations/` named **`NNN_snake_name.sql`** (3-digit, sequential, zero-padded).

- **Numbering:** always use the **next free number** (`ls supabase/migrations | tail`). Never reuse a number. Gaps are OK (a number may be reserved for an open PR — e.g. 102 was held for #333 while #331 took 103/104). A feature branch cut from an older `main` is the classic trap: it grabs a number `main` has since taken → two files share `NNN`. **CI guards this** — `scripts/check-migrations.mjs` runs in the `build-and-test` job and fails on duplicate prefixes.
- **Write them idempotent** (`IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP … IF EXISTS`) so re-application is safe.
- **Application is manual, staging-first.** Apply to staging (`agtahelcbqaqhwaqqius`), then production (`ffprvxvsjvaswwmzeizx`) at promote — via Supabase MCP `apply_migration` (records the migration so a later `db push` won't re-run it) or `supabase db push`. The deployed code expects the schema, so **apply migrations BEFORE promoting the code** (additive/backward-compatible changes only).
- **Always parity-check prod before a promote** (`list_migrations` + probe the specific columns/functions/policies the new migrations add). See the Session 11 plan-column incident for why a parity check matters.
- **The `plan` column is authoritative** (NOT NULL DEFAULT 'free'); never trust a `?? settings.plan` fallback — see Session 11.

---

## Supabase auth config (code-managed)

Email templates, OTP behaviour, rate limits, and security flags live in `supabase/auth-config*.json` and are applied via `scripts/sync-supabase-auth.sh`. This is the source of truth — **do not edit auth config in the Supabase dashboard**; changes there will drift and get overwritten on next sync.

### Files
- `supabase/auth-config.json` — shared (templates, OTP, rate limits, security flags)
- `supabase/auth-config.staging.json` — staging overrides (site_url, allowlist, sender email)
- `supabase/auth-config.production.json` — production overrides (same shape)

### Workflow
1. Edit `supabase/auth-config.json` (or the env override for env-specific values)
2. Open PR; `--dry-run` output in PR description is appreciated
3. After merge, run sync against both envs:
   ```
   ./scripts/sync-supabase-auth.sh staging
   ./scripts/sync-supabase-auth.sh production
   ```

`SUPABASE_ACCESS_TOKEN` (PAT from https://supabase.com/dashboard/account/tokens) must be exported in your shell. The script is idempotent — re-running is a no-op.

### Project refs
- Staging: `agtahelcbqaqhwaqqius`
- Production: `ffprvxvsjvaswwmzeizx`

---

## Development Guidelines
- Mobile-first: design at 390px, then scale up
- Performance budget: booking page < 100KB JS, LCP < 1.5s
- Accessibility: WCAG 2.1 AA minimum
- i18n ready from day 1 (English, German, Italian, French)
- All API responses < 200ms
- Zero account friction for guests
- Every action on manager side should be achievable in ≤ 2 taps
