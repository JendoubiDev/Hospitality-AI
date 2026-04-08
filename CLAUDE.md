# CLAUDE.md — Booking System Project

## Project Overview

Building an innovative room booking system for small hospitality businesses (B&Bs, boutique hotels, small guesthouses with 1-10 rooms). The goal is to be a simpler, faster, more user-friendly alternative to Lodgify and similar PMS platforms.

**Working name:** Casa Serena (placeholder)
**Target market:** Small property managers in Europe, initially German/Italian/French-speaking markets
**Primary language:** English (documentation), multilingual product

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

## MVP Scope (Phase 1)

**Build first (4-8 weeks):**
- [ ] Guest booking page (single shareable link)
- [ ] Room listing with photos, prices, availability calendar
- [ ] Booking flow (dates → room → guest info → payment)
- [ ] Stripe payment integration
- [ ] Email confirmation
- [ ] Manager dashboard (bookings list, calendar view)
- [ ] Basic task management (cleaning checklist)

**Phase 2 (weeks 8-16):**
- [ ] WhatsApp integration (confirmations, check-in codes)
- [ ] AI message suggestions for manager
- [ ] Guest CRM (returning guest detection)
- [ ] Extras/add-ons system
- [ ] Smart lock integration (Nuki)
- [ ] Digital guest guide

**Phase 3 (weeks 16-24):**
- [ ] OTA channel sync (Booking.com, Airbnb)
- [ ] Dynamic pricing
- [ ] Analytics dashboard with P&L
- [ ] AI concierge for guests
- [ ] Review collection system
- [ ] Loyalty/re-engagement automation

---

## Design System

### Colors
```
Primary Green:     #2C5F2D (actions, confirmations, selected states)
Background:        #FDFBF7 (warm off-white)
Surface:           #FFFFFF
Border:            #EDE8DE
Text Primary:      #1A1A1A
Text Secondary:    #8B7E6A
Text Muted:        #B0A898
Input Background:  #F5F0E8
Success:           #4CAF50
Warning:           #FF9800
Error:             #F44336
Info:              #2196F3
WhatsApp Green:    #25D366
```

### Typography
- **Font:** DM Sans (Google Fonts)
- **Headings:** 26-28px, weight 700-800, letter-spacing -0.5px
- **Body:** 14-16px, weight 500
- **Labels:** 10-12px, uppercase, letter-spacing 1-1.5px, weight 600
- **Numbers/KPIs:** 22-36px, weight 800

### Border Radius
- Cards/Modals: 20px
- Buttons: 14-16px
- Inputs: 14px
- Tags/Badges: 8px
- Status dots: 50%

### Spacing
- Page padding: 24px
- Card padding: 16-20px
- Gap between cards: 8-14px
- Section spacing: 20-24px

---

## Key Files
- `CLAUDE.md` — This file (project context)
- `booking-flow-wireframe.jsx` — Guest booking prototype
- `manager-dashboard-wireframe.jsx` — Manager dashboard prototype
- FigJam board: https://www.figma.com/file/9F2rmTDshAUi6jESI4C6sn/Booking-system

---

## Development Guidelines
- Mobile-first: design at 390px, then scale up
- Performance budget: booking page < 100KB JS, LCP < 1.5s
- Accessibility: WCAG 2.1 AA minimum
- i18n ready from day 1 (English, German, Italian, French)
- All API responses < 200ms
- Zero account friction for guests
- Every action on manager side should be achievable in ≤ 2 taps
