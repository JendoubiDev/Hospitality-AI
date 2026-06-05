# Swiss Market Support — Design Spec

**Date:** 2026-06-06
**Status:** Approved (brainstorming session with visual companion)
**Scope:** Full product support for Swiss hosts (German/French-speaking Switzerland), pilot-ready.

---

## Context

Bedly is expanding from Italy/EU to Switzerland. Candidate pilot hosts are in German/French-speaking cantons. Bedly is headquartered in CH (Stripe Connect already defaults to `country=CH`, `src/lib/stripe/connect.ts`), so there is no cross-border platform/entity issue — Switzerland is the home market.

The validated finding: **the Swiss journey is structurally identical to the Italian one.** Three things change — currency (transversal), tourist tax (Kurtaxe), and guest-registration compliance (Meldewesen instead of Alloggiati Web). TWINT is the only genuinely new guest-side piece. No new infrastructure region is needed (Frankfurt ↔ CH latency is minimal; nFADP has no CH data-residency requirement and CH↔EU adequacy is mutual).

## Core design principle — country-adaptive modules

**The property's country (not the host's account) is the switch** that turns modules on/off. Same pattern as `unit_kind` (Session 10): UI adapts to a property attribute.

| Property in… | Sees | Never sees |
|---|---|---|
| 🇮🇹 Italy | Alloggiati Web (credentials + auto-submit), ROS 1000 export, tassa di soggiorno, EUR | Meldewesen, Kurtaxe label, TWINT |
| 🇨🇭 Switzerland | Meldewesen (cantonal export), Kurtaxe, CHF, TWINT in widget | Alloggiati Web, ROS 1000 |

Today the Alloggiati section in `src/app/manager/settings/property/page.tsx:139` renders for **all** hosts unconditionally — this gating does not exist yet and is a prerequisite.

A multi-property host can mix countries (e.g., 2 properties in IT + 1 in CH); every module decision is per-property.

## Validated journeys

### Host (Ursula, B&B in Bern)

| # | Step | Status |
|---|---|---|
| H1 | Signup + setup wizard (DE/FR already supported) | works today |
| H2 | Property currency = CHF (derived from CH address or asked in setup; no currency selector exists today) | adapt |
| H3 | Stripe Connect Express `country=CH`, CHF payouts | works today |
| H4 | Configure Kurtaxe in settings (rate/person/night, adult/child) | **new** |
| H5 | Compliance settings show "Meldewesen" + canton selector — **no credentials** (export-only) | **new** |
| H6 | Booking received (notifications, auto-charge) | works today |
| H7 | Post check-in: download pre-filled Meldeschein PDF; monthly Kurtaxe report | **new** |
| H8 | Stats/receipts in CHF; guard against summing mixed EUR+CHF in aggregates | adapt |

### Guest (German couple booking in Bern)

| # | Step | Status |
|---|---|---|
| G1 | Widget + dates, locale auto-detect (DE) | works today |
| G2 | Prices in CHF, Swiss formatting (`CHF 1'250.00` via `Intl.NumberFormat`) | adapt |
| G3 | Kurtaxe in the order summary (see UX decisions) | **new** |
| G4 | TWINT payment option (CHF-only; Stripe-native) | **new** |
| G5 | Confirmation + email | works today |
| G6 | Check-in wizard (docs + Didit) — already collects everything a Meldeschein needs | works today |
| G7 | Stay portal; final receipt in CHF + informational VAT line | adapt |

## UX decisions (validated on mockups)

1. **Kurtaxe collection mode — host's choice (option C).** Settings toggle: "collect online" (default) or "pay on arrival".
   - Online: summary line `Kurtaxe Bern — CHF 4.30 × 2 Erw. × 3 Nächte = CHF 25.80`, included in the paid total.
   - On arrival: excluded from the online total; amber notice box `Kurtaxe nicht inbegriffen: CHF 25.80 — vor Ort zu bezahlen`.
2. **Kurtaxe engine is generic, not CH-only.** Italy has tassa di soggiorno too (missing from Bedly today). One engine; configuration differs (currency, communal rates). Building it for CH gives it to Italian hosts for free.
3. **Kurtaxe math:** `adult_rate × adults × nights`, children below a configurable age exempt (or reduced child rate). Snapshot the computed amount on the booking at creation time.
4. **TWINT** appears in the payment-method list only when property currency is CHF (Stripe constraint), positioned first with a "Schweizer Nr. 1" hint. Cards + Apple Pay unchanged.
5. **VAT line is informational, not additive** — `inkl. MWST 3.8% (Beherbergung)` under the total; final price unchanged. If host is exempt (< CHF 100k turnover, leaves VAT fields empty), the line disappears. Existing `vatRate`/`vatNumber` fields in the Tax settings section are reused; hint text explains the 3.8% Sondersatz and the exemption.
6. **Meldewesen = assisted export, no auto-submit in v1.** Cantonal reporting is fragmented (different forms, mostly no public API). The host selects a canton in settings (no credentials); Bedly generates a pre-filled Meldeschein PDF per booking from check-in wizard data. Same pattern as the ROS 1000 assisted export (Session 9). Per-canton integrations only if a pilot host genuinely needs one.
7. **Monthly Kurtaxe report** in the compliance area: person-nights + total CHF per month, CSV export, for the periodic declaration to the commune/tourist board. Computed from bookings — likely the highest-value administrative gift for Swiss hosts.
8. **CompliancePanel for CH** (booking detail): guest documents status, "Meldeschein ready" status, Kurtaxe collected status, pink "Scarica Meldeschein (PDF)" button.
9. **Access-code release gate:** CH properties have no automated compliance provider, so they release on manifest-completeness only — this is already the current behavior for provider-less properties; the Meldewesen export must NOT gate the release.

## Technical decomposition (implementation order)

### 1. CHF end-to-end (foundations)
- Explicit `country` on properties (derive from address, confirm in setup wizard) driving currency default and module gating.
- Audit the full money chain for currency correctness: room/extras prices, manual bookings, refunds, `charge-balances` cron, fees (`src/lib/stripe/fees.ts`), receipts.
- Stats aggregation: prevent summing EUR+CHF for mixed-currency hosts (per-currency totals or scope-aware display).
- Locale-aware price formatting (`Intl.NumberFormat`, de-CH/fr-CH) replacing the bare `CHF ${amount}` in `src/lib/geo-pricing.ts`.

### 2. TWINT
- Add `twint` to `payment_method_types` in `src/app/api/stripe/checkout/route.ts` when `propertyCurrency === "chf"`.
- Verify webhook/refund paths (TWINT supports refunds, no recurring).

### 3. City-tax engine (CH + IT shared)
- Config in `properties.settings.city_tax` (jsonb, no migration): `{ enabled, adult_rate, child_max_age, child_rate, collect: "online" | "onsite", label }`.
- Booking-time snapshot: `bookings.city_tax_amount` (migration) + summary line in widget, emails, receipts.
- Settings UI card in the Tax section (toggle + rates + collection mode).
- Monthly report endpoint + CSV export.

### 4. Meldeschein export
- Canton field in property settings (CH only).
- `GET /api/manager/bookings/[id]/meldeschein-export` → pre-filled PDF; reuses `loadComplianceBooking` (`src/lib/compliance/booking-data.ts`).
- CompliancePanel CH variant; country-gate the Alloggiati settings section (prerequisite from the core principle).

### 5. Legal + receipts polish (pre-onboarding)
- Privacy/Terms in DE and FR (currently post-launch backlog → becomes a blocker for CH hosts).
- VAT informational line on receipts (3.8% hint + CHE number format).
- Extend planned CH legal review to host-facing terms.

## Out of scope (v1)

- Per-canton police API integrations (revisit on pilot demand).
- QR-bill (Swiss invoice standard) — B2B stays only, later phase.
- HESTA (federal accommodation statistics) export — flagged, not designed; revisit during pilot.
- Automatic commune-rate database for Kurtaxe (host enters their commune's rate manually; hint text points to the communal website).
- New infra region / `ch.bedly.io` — not needed.

## Open questions

- Where exactly does the currency choice surface in the setup wizard for CH addresses (auto with confirm vs explicit selector)?
- Mixed-currency stats: per-currency KPI split vs converted display (needs a design pass in sub-project 1).
- Meldeschein PDF layout: is there a widely-accepted generic format, or do we offer per-canton templates? (Start generic; validate with the first pilot host's canton.)
