Bedly / Hospitality-AI — Project Overview

Purpose
- Build a mobile-first, simple room booking system for small hospitality businesses (B&Bs, boutique hotels, guesthouses with 1–10 rooms).
- Focus on rapid setup (15 minutes), transparent pricing, and a single beautiful booking page (Linktree-style).

Target market
- Small property owners and managers in Europe (initially DE/IT/FR languages supported), single-operator businesses.

Key product pillars
1. Guest-first booking experience: no account wall, 3-tap booking, fast payments (Stripe), WhatsApp-first confirmations.
2. Manager dashboard: bookings, calendar, inbox, tasks, P&L per stay.
3. AI features: email/chat suggestions, translations, AI-driven pricing guidance (feature-gated).
4. Compliance: regional compliance support (Alloggiati Web for Italy), assisted exports where automation isn’t possible.

Important notes
- Mobile-first design (390px baseline)
- PWA-ready (manifest + service worker)
- DS: agency-ds-v2 with Airbnb theme
- Backend: Next.js API routes + Supabase (Postgres) + Supabase Auth
- Payments: Stripe for subscriptions & payments
- Messaging: Resend for email, Twilio/Meta for WhatsApp (provider integration not included by default)

See docs/architecture.md for detailed technical components and interactions.
