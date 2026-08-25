# Legal drafts — DO NOT PUBLISH AS-IS

These are **draft** legal documents for Bedly, structured to be handed to a
qualified Swiss / EU tech lawyer for review before publication.

**This is NOT legal advice.** The drafts were produced from standard SaaS
patterns and the architectural decisions in the companion Notion specs.
They reflect the intent of the Bedly legal framework but cannot be relied
on as binding contracts without professional review.

## Documents

| File | Purpose | Lawyer effort |
|---|---|---|
| [`terms-of-service.md`](./terms-of-service.md) | SaaS subscription, platform disclaimer, merchant-of-record | Full redline pass |
| [`dpa.md`](./dpa.md) | GDPR art. 28 data processing agreement | Review against host's template if any |
| [`privacy-policy.md`](./privacy-policy.md) | GDPR art. 13-14 + Swiss nFADP privacy notice | Full redline pass |
| [`guest-terms.md`](./guest-terms.md) | Short widget-facing terms at booking checkout | Review |

## Framework reference

- Notion spec: **[Bedly — Contract Structure v1](https://www.notion.so/34aad6f8f5618186a51afeba652af6f4)** (structure + rationale)
- Notion spec: **[Bedly — Stripe Connect Express (v1)](https://www.notion.so/34aad6f8f561810486abcaf81c1f3643)** (payment architecture these docs reflect)

## Placeholders used

Throughout the drafts, bracketed placeholders mark values to be confirmed:

- `[Bedly AG]` — legal entity name once incorporated
- `[Registered address]` — Swiss registered office
- `[Company number]` — Swiss commercial register ID
- `[VAT number]` — Swiss + EU VAT IDs
- `[effective_date]` — date of publication
- `[version]` — document version, currently `1.0-draft`

## Workflow

1. Read through all four drafts end-to-end
2. Mark anything that feels unclear, wrong, or missing
3. Send the full `docs/legal/drafts/` folder to the chosen lawyer along with
   the [lawyer brief](https://www.notion.so/34aad6f8f5618186a51afeba652af6f4#lawyer-brief)
4. Iterate with the lawyer until v1.0 final
5. Port the finalized text into `src/app/(legal)/*/page.tsx` (or MDX) and publish

## Jurisdiction

- **Governing law:** Swiss (Swiss Code of Obligations)
- **Dispute resolution:** Arbitration in Zurich under the Swiss Rules of International Arbitration
- **EU consumer protection:** Preserved via non-derogable rights clause (Rome I Reg. art. 6)
- **Data protection:** GDPR + Swiss nFADP (aligned since 2023-09-01)

## PSD2-safe architecture

The drafts bake in three key clauses that keep Bedly **outside** the PSD2
license requirement:

1. Bedly is a **technology platform**, not a party to booking contracts
2. **Stripe Payments Europe Ltd.** is the licensed payment institution
3. The **host is the merchant of record** for all bookings

If any of these are removed or softened during legal review, Bedly may fall
back under PSD2 scope and require a €125k capital + PSP license. Flag to
the lawyer that these three clauses are load-bearing.
