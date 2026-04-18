# Bedly — AI Economics & Pricing

**Version:** 1.0
**Last updated:** 2026-04-18
**Owner:** Giuseppe Galati
**Audience:** Founders, investors, backend team, finance

---

## 1. Executive summary

Bedly integrates AI features (guest concierge, inbox reply suggestions, translations, listing generation, manager assistant with tool-calling, and voice-command automation) as a core part of its value proposition. All AI traffic is served through a single Anthropic API key owned by Bedly — customers never hold or configure their own keys.

**Bottom line:** at every realistic scale between 500 and 10,000 active customers, AI cost stays at **~2.7–3% of subscription revenue**. AI is not a cost centre that threatens margins. The real operating cost drivers at scale will be infrastructure, payment fees, and human support — not inference.

This document defines the cost structure, per-plan economics, scale projections, risks, and the pricing strategy Bedly should adopt.

---

## 2. How AI is billed today

```
Customer (subscription) ──▶ Bedly backend ──▶ Anthropic API
                             (Bedly API key)
                                   │
                                   └──▶ Anthropic invoices Bedly
```

- Customers pay Bedly via Stripe (monthly subscription).
- Bedly pays Anthropic at month-end based on cumulative token consumption across all tenants.
- No customer ever sees, configures, or pays Anthropic directly.
- This mirrors the standard SaaS-with-integrated-AI model (Notion AI, Linear AI, Intercom AI, etc.). "Bring your own key" is explicitly rejected: target customers (small B&B owners) do not hold Anthropic accounts.

---

## 3. Model selection strategy

Bedly standardises on a **two-model mix**, no Opus.

| Task | Model | Reason |
|---|---|---|
| Inbox reply suggestions | Haiku 4.5 | Short outputs, high volume, user reviews before sending |
| Guest concierge (FAQ) | Haiku 4.5 | Fixed prompt, predictable questions, aggressive prompt caching |
| Translations | Haiku 4.5 | Linear task, no reasoning |
| Listing generator | Sonnet 4.6 | Nuance and length matter |
| Manager assistant (tool-calling) | Sonnet 4.6 | Accuracy on tool selection is non-negotiable |
| Voice commands → actions | Sonnet 4.6 | Speech-to-text already adds noise; need the strongest NLU |
| Booking creation from command | Sonnet 4.6 | Financial impact if wrong |

**Opus 4.7 is explicitly excluded** from the product surface. A PMS does not require Opus-level reasoning; the 5x cost delta is not justified. Opus is re-evaluated only when multi-step autonomous workflows (e.g. AI-driven dynamic pricing recommendations across 12 months of data) enter the roadmap.

---

## 4. Per-call cost baseline

Assuming an average call size of ~1,200 input tokens and ~500 output tokens, with Anthropic's prompt caching active for the system prompt (system prompt ≈ 1,000 cached tokens, 200 fresh tokens per call):

| Model | Input (cached) | Input (fresh) | Output | **Avg cost / call** |
|---|---|---|---|---|
| Haiku 4.5 | $0.10 / 1M tok | $1 / 1M | $5 / 1M | **~$0.003** |
| Sonnet 4.6 | $0.30 / 1M tok | $3 / 1M | $15 / 1M | **~$0.008** |
| Opus 4.7 (reference) | $1.50 / 1M tok | $15 / 1M | $75 / 1M | ~$0.042 |

With the 60 % Haiku / 40 % Sonnet product mix, the **blended cost is ≈ $0.005 per call**.

Without prompt caching, blended cost rises to ≈ $0.015 per call (3x). Cache-hit-rate is therefore a first-class metric.

---

## 5. Usage per customer

Estimate based on typical small-B&B workload (1–10 rooms, 20–50 bookings/month), combining manual AI interactions with automated workflows (pre-arrival guide, review requests, auto-translations, etc.):

| Profile | AI calls / month | Share of customer base |
|---|---|---|
| Light | ~100 | 40 % |
| Normal | ~300 | 45 % |
| Heavy (power user) | ~800 | 15 % |
| **Weighted average** | **~295** | — |

Average AI cost per customer: **~$1.50 / month** (≈ €1.40).

---

## 6. Per-plan economics

| Plan | Price / month | Incl. AI calls | AI cost (avg) | AI as % of revenue |
|---|---|---|---|---|
| Free | €0 | 20 (Haiku only) | ~€0.05 | n/a |
| Pro | €49 | 1,000 | ~€1.40 | **2.9 %** |
| Business | €149 | 5,000 | ~€3.70 | **2.5 %** |

**Notes:**
- Free quota is deliberately aggressive to limit exposure from non-converting users.
- Pro/Business quotas are set so that a **heavy user stays comfortably within limits**.
- Users hitting the cap enter a soft-overage flow (warning + upgrade prompt), not a hard block — churn risk is higher than the additional inference cost of a few extra calls.

---

## 7. Scale projections

Assumed customer-base distribution: **35 % Free / 50 % Pro / 15 % Business**.

| Active customers | Monthly revenue | AI cost | AI % of revenue | Gross margin after AI |
|---|---|---|---|---|
| 500 | €23,400 | ~€635 | 2.7 % | €22,765 |
| 1,000 | €46,850 | ~€1,270 | 2.7 % | €45,580 |
| 2,000 | €93,700 | ~€2,540 | 2.7 % | €91,160 |
| 10,000 | €468,500 | ~€12,700 | 2.7 % | €455,800 |

At every scale tested, **AI represents less than 3 % of revenue**. The unit economics remain identical because usage distribution scales linearly with the customer base.

---

## 8. Risk analysis

### 8.1 Power-user abuse
A single customer on the Business plan consuming 3,000 calls/month costs Bedly ≈ €14 against €149 revenue → 91 % gross margin on that account. Tolerable.

A worst-case abuse scenario (2,000 Sonnet + 2,000 Opus-misused calls) = €92 cost against €149 revenue → 38 % margin. Sub-optimal but viable; mitigated by Opus being unavailable on the product surface and by per-tenant cost alerts at €20/month.

### 8.2 Anthropic pricing changes
Anthropic token prices have trended **down 50–70 % over the last 18 months**. A hypothetical 50 % price increase would bring total AI cost at 10,000 users to €19,050/month — still < 5 % of revenue. Margin resilience is strong.

### 8.3 Prompt-cache failure
If prompt caching silently breaks (schema mismatch, prompt mutation, etc.), input cost multiplies 3–5×. Total AI cost rises from 2.7 % to ~8 % of revenue. Still not existential, but immediately visible.
- **Mitigation:** monitor `cache_read_input_tokens` / `cache_creation_input_tokens` ratio per endpoint; alert if drift > 20 %.

### 8.4 Runaway automation
A bug in a workflow could loop AI calls indefinitely for a single tenant.
- **Mitigation:** per-tenant daily cost circuit breaker; automated pause if spending > €5/day single tenant.

### 8.5 Regulatory & privacy
AI prompts can contain PII (guest names, emails, Wi-Fi passwords). Anthropic's data-retention policy (currently zero-retention with ZDR enabled) must be verified and contractually enforced before any enterprise/EU-compliance-heavy customer is onboarded.

---

## 9. Pricing recommendation

- **Retain the current Pro €49 / Business €149 tiers.** The 97 % gross margin after AI absorbs infrastructure, payments, and support with room left over.
- **Do not introduce usage-based AI billing to customers in V1.** Predictable monthly pricing is a differentiator vs. Lodgify. Re-evaluate after 12 months of production data.
- **Impose hard caps on the Free tier** (20 calls/month, Haiku only) to prevent zero-revenue abuse.
- **Apply soft overage on Pro/Business** (continue serving past the quota, surface an upgrade prompt, bill €0.02 per extra call only if consistently over cap for two months).

---

## 10. Instrumentation requirements

To operate this model, the backend must ship the following in the next milestone:

1. A persisted `ai_usage` table capturing every Anthropic call (user, tenant, endpoint, model, tokens, cost, source).
2. A single server-side wrapper `withAIUsage()` that all endpoints must use — no direct `fetch(api.anthropic.com)` anywhere else.
3. A pre-flight quota check against the tenant's plan.
4. A dashboard (admin-facing + tenant-facing) showing current period usage and cost.
5. Per-tenant cost alerts (Slack/email) at €20/month.
6. Cache-hit-rate metric exported to monitoring.

The full schema and implementation plan are covered in `docs/ai-usage-dashboard.md`.

---

## 11. Open questions for the team

- Do we expose AI usage breakdown to customers in the UI, or only aggregate "X / Y calls used"?
- Should workflows consume the same quota as manual actions (current proposal: yes), or be billed as a Business-plan-only feature?
- At what usage threshold do we offer a custom Enterprise plan?
- Does the EU AI Act impose disclosure duties on AI-generated content sent to guests (e.g. concierge replies)? Legal review required before GA.
