# Spec — Revenue Model: base + per-unit pricing

**Date:** 2026-07-01
**Origin:** Strategy session with Giuseppe. The flat-fee model (Pro €49 / Business €149) under-captures value from larger properties: a 15-room boutique and a 3-room B&B both pay €49 (both fit under Pro's 15-room cap), and a 3-property / 30-unit host pays the same €149 as a 3-room one. The flat model does not scale with the value delivered. Goal: **stop leaving value on the table from larger hosts, without touching the "zero commissions" anti-Lodgify claim.**

## Decision

Replace the flat per-plan pricing with a **base + per-unit** model on a single self-service paid plan, keeping a Free tier for acquisition and an Enterprise tier for agencies. Price scales with **size** (rooms/units + properties), never with bookings. The "zero commissions / no hidden fees" positioning stays intact — it is the core differentiator vs Lodgify (1.9% booking fee + 0.8% dynamic pricing).

Guiding principle: **price on the value metric that scales (size), not on a feature paywall.** Because per-unit already captures value from larger hosts, feature-gating can be minimal — everything is included in the paid plan.

## The plans

| | **Free** | **Bedly Pro** | **Enterprise** |
|---|---|---|---|
| **For whom** | Acquisition, micro-hosts | The core of the business | Property managers / agencies |
| **Price** | €0 | **€19** base + **€10**/additional property + **€8**/room-unit | Custom (contact us) |
| **Limits** | 1 unit, ~15 bookings/month | up to **5 properties / 30 units** | above threshold |
| **Features** | Booking + widget core | **Everything included** (AI, multi-property, compliance) | Everything + dedicated support, assisted onboarding |

### Rules

- **Single self-service paid plan** — simplicity ("simpler than Lodgify"). No feature paywall; per-unit captures the value.
- **Unit = room** — a room and an apartment cost the same (€8), consistent with `rooms.unit_kind` (Session 10 unit-inventory). More units in one property = more €8 line-items under one base.
- **Base is per-property, discounted on additional properties** — first property €19 base, each additional property €10 base. A property is a real operational entity (own booking page, own calendar, own Alloggiati credentials, own team) so it warrants a base; the discount rewards land-and-expand (portfolio hosts are the highest-value, stickiest customers).
- **Enterprise threshold: 5+ properties or 30+ units.** Above this the self-service model no longer fits (dedicated support, assisted onboarding, volume) → custom pricing. Preserves the tier where real margin and real cost-to-serve live.
- **Annual billing** — pay 10 months instead of 12 (~17% off). Standard SaaS; improves cash flow and reduces churn.
- **Geo-pricing** — same numbers in **CHF** for Switzerland, reusing `src/lib/geo-pricing.ts` (CH → CHF, else EUR).
- **No commission** — `application_fee_amount` stays null on bookings. The claim is a hard constraint, not negotiable.

## Worked examples

| Host | Formula | Today | New |
|---|---|---|---|
| B&B, 3 rooms | 19 + 3×8 | €49 | **€43** ↓ |
| Boutique, 8 rooms | 19 + 8×8 | €49 | **€83** |
| Residence, 15 units | 19 + 15×8 | €49 | **€139** |
| 2 properties (6 + 4 rooms) | 19 + 10 + 10×8 | €49 | **€109** |
| 3 properties, 30 units total | 19 + 20 + 30×8 | €149 | **€279** |

Net effect: the small host pays **less** (acquisition ↑), the large host finally pays proportionally (value capture ↑), average ACV rises (CAC payback ↑). The single most important fix: a 3-property / 30-unit host stops paying the same €149 as a 3-room one.

## Existing-customer migration (grandfathering)

~29 production properties are on the current flat pricing. **Grandfather every current paying customer at their current price for 12 months**, then transition with advance notice. No customer sees a surprise increase → zero churn from re-pricing. New signups start on the new model immediately.

## Implementation surface (for the plan phase — not built in this spec)

This spec defines the model. Implementation (separate plan) will touch:

1. **`src/lib/plans/config.ts`** — replace `PLAN_PRICES` flat map + `PLAN_LIMITS` room caps with a pricing function `computePrice({ properties, units, currency })` returning base + per-property + per-unit. Keep `Plan` as `free | pro | enterprise` (drop `business` as a separate tier; its multi-property capability folds into Pro). Preserve `PLAN_FEATURES` but collapse Pro/Business feature sets into one "pro" set (everything included).
2. **Stripe products** — Pro becomes a metered/quantity subscription: a base recurring price + per-property quantity + per-unit quantity (Stripe supports multiple line items / graduated pricing). Enterprise stays manual. Billing portal + webhook lifecycle must read quantities.
3. **`plan` column authority** — unchanged: the column stays the source of truth (Session 11 lesson). Quantities (property/unit counts) drive the invoice, but tier resolution still reads `properties.plan`.
4. **Pricing page** — replace the static 3-tier table with an interactive estimator ("how many properties / rooms?") + the grandfathering note for existing customers.
5. **Grandfathering** — a `price_locked_until` (or settings flag) on existing paying properties; billing uses legacy price until the date, then migrates. Backfill for the ~29 current properties.
6. **`canAddRoom` / limit gates** — no longer hard-block at a room cap within Pro; instead each added unit increments the subscription quantity (with a confirm-cost UX). Hard caps only at the Enterprise threshold (5 properties / 30 units → prompt "contact us").

## Open questions (defer to plan phase)

- Stripe: metered vs quantity-based subscription items for per-unit — quantity-based is simpler and matches "you pay for what you have" (not usage). Lean quantity-based.
- Proration when a host adds/removes a unit mid-cycle — follow Stripe default proration.
- Whether the Free tier keeps the current `maxBookingsPerMonth: 10` or moves to ~15 — cosmetic, decide at build.
