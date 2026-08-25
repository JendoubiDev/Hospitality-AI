# Stripe Connect — Host-level account model

**Status:** Draft — pending implementation plan
**Date:** 2026-06-02
**Authors:** Giuseppe, Claude
**Related:** `src/app/api/stripe/connect/*`, `src/app/h/[handle]/page.tsx`, migration trail 080+

---

## Problem

Today `properties.stripe_account_id` is per-property: every property a host configures requires its own Stripe Connect Express account, with its own KYC, IBAN, and onboarding session. This is over-restrictive for the common case where a single host (individual or company) owns multiple properties under the same legal entity. The fiscal/tax obligation in Italy (and most EU jurisdictions for short-term rentals) is on the **legal entity** receiving the income, not the individual property — so a one-to-many host→property relationship through a single Stripe account is both legally correct and operationally lighter.

Concrete symptom: host with 2 properties hits the `/h/[handle]` profile page and sees both cards marked "Prossimamente / Non disponibile" because each property's `stripe_charges_enabled` is independently false. To unblock, the host must complete two separate Stripe KYC sessions for what is fiscally the same person.

## Goals

1. A host onboards **once per legal entity**, not once per property.
2. A property can be **attached to** an existing Stripe Connect account belonging to its owner, with one click and no KYC.
3. The multi-entity case (e.g., one property owned by individual, another by an SRL) is still cleanly supported — host can create additional Connect accounts and pick per-property which to use.
4. Zero data loss for the existing hosts in production (currently all on the per-property model, though most have `stripe_account_id = null` and have not yet onboarded).
5. Webhook handling becomes simpler: `account.updated` writes to one row instead of fanning out across N properties.

## Non-goals

- Splitting payouts across multiple bank accounts per Connect account (Stripe limitation, not our concern).
- Cross-account transfers / platform fees / application fees — Bedly's pricing remains subscription-only, no per-transaction fee on Connect.
- Replacing Stripe Connect with a different processor.
- UI for moving an in-flight booking to a different account (refund + rebook is the path; not automated).

## Design

### Data model

New first-class table: a Connect account is its own entity, owned by a `user` (host). Properties reference it via FK.

```sql
create table public.stripe_connect_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  stripe_account_id text not null unique,           -- acct_xxx from Stripe
  country text not null,                             -- ISO-3166-1 alpha-2, derived at create time
  business_type text,                                -- 'individual' | 'company' (mirror of Stripe)
  label text,                                        -- host-visible: "Conto principale", "Acme SRL"
  charges_enabled boolean not null default false,
  payouts_enabled boolean not null default false,
  onboarding_status text not null default 'not_started',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index on stripe_connect_accounts (owner_user_id) where deleted_at is null;
```

```sql
alter table public.properties
  add column stripe_connect_account_id uuid
    references public.stripe_connect_accounts(id) on delete set null;

create index on properties (stripe_connect_account_id);
```

The legacy columns on `properties` (`stripe_account_id`, `stripe_charges_enabled`, `stripe_payouts_enabled`, `stripe_onboarding_status`) are kept for one release after the code switch as a rollback safety, then dropped in a follow-up migration.

### RLS

- `stripe_connect_accounts` SELECT/UPDATE: `owner_user_id = auth.uid()`. Hosts see only their own accounts.
- `stripe_connect_accounts` INSERT: service role only — rows are created by the `/api/stripe/connect/accounts` route via the admin client after the Stripe API call succeeds.
- `properties.stripe_connect_account_id` writes: covered by existing property RLS (host can update their own properties).

### API surface

The current 3 Connect routes are reshaped:

```
GET    /api/stripe/connect/accounts                       — list host's accounts (excludes soft-deleted)
POST   /api/stripe/connect/accounts                       — create new (replaces create-account)
                                                            body: { country?, label? }
                                                            returns: { accountId, onboardingUrl, status }

POST   /api/stripe/connect/properties/:id/attach          — link existing account to property
                                                            body: { accountId }
                                                            422 if accountId is soft-deleted

POST   /api/stripe/connect/properties/:id/detach          — unlink (FK = null)

GET    /api/stripe/connect/onboarding-link?accountId=...  — unchanged shape, now keyed by account, not property

POST   /api/stripe/connect/refresh-status                 — operates on stripe_connect_accounts row
```

The `POST /accounts` route is owner-keyed (`requireAuth` + `requireMfa: true`) and no longer takes `propertyId`. The account is the host's, not the property's. The property→account link is an explicit `attach` step that the wizard or settings page performs after Stripe returns `charges_enabled=true`.

### Webhook handler

`account.updated` simplifies: look up the single `stripe_connect_accounts` row by `stripe_account_id`, update `charges_enabled` / `payouts_enabled` / `onboarding_status`. Properties read these via FK join — no fanout, no risk of drift.

### Bookable derivation

`src/app/h/[handle]/page.tsx:91`:

```ts
// before:
bookable: Boolean(p.stripe_charges_enabled)
// after:
bookable: Boolean(p.connect_account?.charges_enabled)
```

with the corresponding Supabase select expansion:
```ts
.select("..., connect_account:stripe_connect_accounts(charges_enabled)")
```

All other call sites that read `properties.stripe_account_id` (notably `src/app/api/stripe/checkout/route.ts:86`) follow the same join pattern. The checkout flow continues to create the session on the connected account via `stripe.checkout.sessions.create(sessionParams, { stripeAccount })` — only the lookup path changes.

### Onboarding UX

**Wizard "Pagamenti" step (new property creation):**

- Host with 0 accounts → single CTA "Configura pagamenti" → opens Stripe Connect onboarding in new tab → host completes KYC → tab closes → wizard polls `refresh-status` → step auto-advances when `charges_enabled=true`.
- Host with 1+ accounts → radio list of accounts (default-selected: first non-deleted with `charges_enabled=true`) plus a "Crea un nuovo conto per questa struttura" option. Selecting an existing account performs an `attach` call (no Stripe page). Selecting "new" opens the same onboarding flow as the 0-account case.

**Property Settings → Pagamenti (existing property):**

Card shows linked account label, masked `acct_xxx`, status (Active / Onboarding incomplete), bank IBAN last-4 (from Stripe `external_accounts` if available), and two actions: "Cambia conto" (dropdown of host's accounts + "Crea nuovo") and "Apri dashboard Stripe" (account-login link via Stripe API).

**Country mismatch warning:** if the property address country differs from the linked account's country, show a soft banner: *"Questa struttura è in {country} ma è collegata a un conto Stripe {accountCountry}. È legalmente OK se dichiari il reddito nello stesso paese del conto. Se l'attività è gestita da un'entità locale, [crea un conto separato]."* Soft only — does not block.

### Soft delete semantics

Removing an account in the UI sets `deleted_at = now()`. All properties pointing to that account have their FK nulled (`on delete set null` covers the cascade; explicit UPDATE used because we soft-delete, not hard-delete). Affected properties immediately become `bookable = false` on `/h/[handle]`.

In-flight bookings already paid into that Connect account are untouched — funds, refunds, disputes continue to flow through the Stripe-side account, which Bedly does not close. The host can re-attach the account later by un-soft-deleting (admin operation) or — if Stripe has actually closed the account — the row stays soft-deleted and the booking history points to a historical reference.

UI confirmation dialog before delete enumerates affected properties: *"X properties attive useranno il fallback / verranno disattivate. Bookings esistenti su questo conto restano accessibili dal dashboard Stripe."*

### Migration

Two-phase, zero-downtime:

**Phase 1 (one migration file):** add `stripe_connect_accounts` table, add `stripe_connect_account_id` FK on `properties`. Backfill:

```sql
insert into stripe_connect_accounts
  (owner_user_id, stripe_account_id, country, business_type,
   charges_enabled, payouts_enabled, onboarding_status, label)
select distinct on (p.stripe_account_id)
  p.owner_user_id,
  p.stripe_account_id,
  coalesce(extract_country_from_address(p.address), 'IT'),
  'individual',
  coalesce(p.stripe_charges_enabled, false),
  coalesce(p.stripe_payouts_enabled, false),
  coalesce(p.stripe_onboarding_status, 'not_started'),
  p.name
from properties p
where p.stripe_account_id is not null
  and not exists (
    select 1 from stripe_connect_accounts s
    where s.stripe_account_id = p.stripe_account_id
  );

update properties p
   set stripe_connect_account_id = s.id
  from stripe_connect_accounts s
 where p.stripe_account_id = s.stripe_account_id
   and p.stripe_connect_account_id is null;
```

The `extract_country_from_address` helper is added in the same migration and uses CAP / city heuristics with `IT` fallback. The fallback is safe because a wrong country can be corrected by the host re-running onboarding, which writes the correct country from Stripe's response.

In production today (2026-06-02): the only `stripe_account_id` values are null. The backfill is a no-op, but the SQL is written to handle the general case for staging and any host who onboards between merge and deploy.

**Phase 2 (separate migration, one release later):** drop the legacy columns:

```sql
alter table properties
  drop column stripe_account_id,
  drop column stripe_charges_enabled,
  drop column stripe_payouts_enabled,
  drop column stripe_onboarding_status;
```

### Code-level callsite map (all places that read property-level Stripe state today)

- `src/app/api/stripe/checkout/route.ts:86,95,307` — checkout session creation, persists `stripe_account_id` on booking. Replace with join + read `connect_account.stripe_account_id`. The `bookings.stripe_account_id` column stays as-is (historical record of which account processed the payment — needed for `reconcile-stripe` to call Stripe with the correct `stripeAccount`).
- `src/app/api/stripe/connect/create-account/route.ts` — rewritten as `/accounts` POST (host-keyed, no propertyId).
- `src/app/api/stripe/connect/onboarding-link/route.ts` — accepts `accountId` instead of deriving from property.
- `src/app/api/stripe/connect/refresh-status/route.ts` — operates on `stripe_connect_accounts` row.
- `src/app/api/stripe/connect/webhook/route.ts` — `account.updated` writes single row.
- `src/app/h/[handle]/page.tsx:91` — `bookable` via join.
- `src/app/api/bookings/[ref]/reconcile-stripe/route.ts` — already reads `bookings.stripe_account_id`, unchanged.
- `src/app/api/bookings/charge-balance/route.ts` and `src/app/api/cron/charge-balances/route.ts` — same as above.
- `src/app/api/booking/cancel/route.ts` — same as above.
- `src/app/api/stripe/refund/route.ts` — same as above.
- `src/app/manager/settings/payouts/page.tsx` — full rewrite for the new account list / attach UI.
- `src/lib/mocks/stripe-connect.ts` — test fixtures updated to match new shape.

## Testing

**Unit (Vitest):**
- `POST /accounts` with host 0 accounts → creates row, returns onboarding URL.
- `POST /accounts` with host 1 account → creates a second, both visible in GET.
- `POST /properties/:id/attach` with `accountId` owned by a different user → 403.
- `POST /properties/:id/attach` with soft-deleted `accountId` → 422.
- Webhook `account.updated` → single row update; downstream property `bookable` query reflects new state.

**Integration:**
- Apply migration to staging snapshot, verify row counts pre/post and FK consistency for the 3 pilot hosts.
- Snapshot test of `/h/[handle]` JSON response for: account active, account onboarding-incomplete, FK null. `bookable` correct in all three.

**E2E manual (staging, Stripe sandbox):**
1. Host with 0 accounts: setup new property → Connect wizard → KYC test mode → property `bookable=true` on `/h/[handle]`.
2. Same host: create second property → step Pagamenti pre-selects first account → 1 click `attach` → `bookable=true` with no KYC.
3. Same host: create third property → "Crea conto separato" → second KYC → property 3 `bookable=true`, properties 1+2 unchanged.
4. Remove second account → property 3 becomes "Non disponibile", properties 1+2 unchanged.

## Open questions

None at spec time. Three sub-decisions resolved during brainstorming:
- `label` field is host-editable, auto-populated from Stripe business name (or "Conto personale" fallback).
- Country backfill uses address-derived heuristic with `IT` fallback; corrected at next webhook from Stripe.
- Soft delete is reversible (admin op); UI shows it as permanent.

## Risks

- **Webhook ordering vs attach race:** if `attach` succeeds but the next `account.updated` webhook for that account fires before the attach is committed, the property's bookable status briefly lags by one webhook tick. Acceptable — converges within seconds.
- **Multi-currency property on single-country account:** existing FX path covers it; flagged here as known-good rather than risk.
- **Host who has already split entities and runs 2 properties on 2 separate accounts today:** preserved as-is by backfill (1:1 mapping). They see no change.
