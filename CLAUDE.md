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

### Additional features (session 4)
- [x] **Stripe webhook hardening** — Event logging table, idempotency by event ID, retry with backoff, error logging
- [x] **Dynamic property names** — getProperty() helper, PlanContext exposes propertyName/initials/tagline, no more hardcoded "Casa Galati" in code
- [x] **Marketing i18n 100%** — All pages fully translated (nav, footer, testimonials, pricing features, AI co-host, FAQ, help center)
- [x] **Help center i18n** — HelpContent component with 6 FAQ categories × 4 languages, /it/help, /de/help, /fr/help pages
- [x] **Staging/Production environments** — main → staging.bedly.io (preview), production → bedly.io (live)
- [x] **GitHub ↔ Vercel integration** — Auto-deploy on push, production branch protection
- [x] **Collaboration workflow** — Documented on Notion, branch naming conventions, PR-based workflow

### Remaining — Blockers (before launch)
- [x] ~~**Stripe payment integration**~~ — Guest checkout, webhook, subscription, billing portal all working end-to-end
- [x] ~~**Domain bedly.io**~~ — Configured with Vercel, staging.bedly.io for testing
- [x] ~~**Cookie consent banner**~~ — CookieBanner component implemented in layout
- [ ] **Legal review by lawyer** — CH + EU tech/privacy
- [x] ~~**Supabase production project**~~ — bedly-production (eu-central-1) separate from dev (eu-west-1)

### Remaining — High Priority (post-launch)
- [ ] Rate limiter persistence (Upstash/Vercel KV)
- [ ] Error monitoring (Sentry)
- [ ] Email domain verification (send from @bedly.io)
- [ ] Alloggiati Web integration (Italy guest reporting)
- [ ] Demo cleanup cron (auto-delete after 24h)
- [ ] Password reset flow (/forgot-password)

### Remaining — Medium Priority
- [ ] Dark mode toggle
- [ ] Room detail pages on landing
- [ ] WhatsApp Business API
- [ ] Stripe billing portal
- [ ] Multi-property architecture

### Remaining — Low Priority
- [ ] OTA channel sync (Booking.com, Airbnb)
- [ ] Dynamic pricing (AI)
- [ ] P&L analytics with expenses
- [ ] Native mobile app (React Native/Expo)
- [ ] Smart lock integration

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
- FigJam board: https://www.figma.com/file/9F2rmTDshAUi6jESI4C6sn/Booking-system

## Database Tables
```
properties, rooms, guests, bookings, extras, payments, tasks, expenses,
messages, guest_documents, reviews, smart_lock_codes, team_members,
stripe_webhook_logs, website_orders, waitlist, partners, audit_logs
```

---

## Development Guidelines
- Mobile-first: design at 390px, then scale up
- Performance budget: booking page < 100KB JS, LCP < 1.5s
- Accessibility: WCAG 2.1 AA minimum
- i18n ready from day 1 (English, German, Italian, French)
- All API responses < 200ms
- Zero account friction for guests
- Every action on manager side should be achievable in ≤ 2 taps
