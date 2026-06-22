# Stay-Terms Acceptance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the auto-generated "contratto di locazione" PDF with a mandatory, in-flow "Termini del soggiorno" checkbox in the direct booking widget, recording the acceptance (snapshot + IP + user-agent) server-side.

**Architecture:** A pure `composeStayTerms()` builds the localized terms text (standard clauses + house rules + cancellation) from property settings; the same function feeds both the widget's read-only display and the server-side snapshot. The widget blocks the pay button until the guest ticks the box and passes `terms_accepted` in the booking payload. `submitBooking` (the single creation path for every widget pay method — card, bank transfer, pay-on-arrival) upserts a `rental_agreements` row with `status='accepted'`, `accepted_method='widget'`. No PDF, no email attachment, no migration (reuse the existing table; `pdf_url` deprecated in place).

**Tech Stack:** TypeScript, Next.js (route handlers + server actions), Zustand, Supabase admin client, Vitest, DS components.

**Spec:** `docs/superpowers/specs/2026-06-05-stay-terms-acceptance-design.md`

---

## File Structure

- `src/lib/agreements/templates.ts` — **modify** — add `STAY_TERMS` + `STAY_TERMS_LABELS` (keep `DEFAULT_TEMPLATES` until Task 9).
- `src/lib/agreements/compose-terms.ts` — **create** — pure `composeStayTerms()`.
- `src/lib/agreements/__tests__/compose-terms.test.ts` — **create**.
- `src/lib/validations.ts` — **modify** — `guestBookingSchema` gains `terms_accepted`.
- `src/app/api/bookings/route.ts` — **modify** — pass `terms_accepted` + IP + user-agent to `submitBooking`.
- `src/lib/actions/booking.ts` — **modify** — replace PDF generation with the acceptance-row upsert.
- `src/lib/actions/__tests__/booking.test.ts` — **modify** — assert the acceptance row.
- `src/lib/stripe/process-checkout-session.ts` — **modify** — delete the agreement block.
- `src/app/api/stripe/webhook/__tests__/route.test.ts` — **modify** — drop agreement mocks/assertions.
- `src/app/api/property/public/route.ts` — **modify** — expose `house_rules` + `agreement_template`.
- `src/components/booking-widget/WidgetDataProvider.tsx` — **modify** — expose `houseRules` + `agreementTemplate`.
- `src/components/booking-widget/store.ts` — **modify** — `termsAccepted` state + payload field.
- `src/components/booking-widget/steps/ReviewStep.tsx` — **modify** — checkbox + expandable terms + disable pay.
- `src/lib/i18n/translations.ts` — **modify** — widget terms keys + manager `agreement.viewText`/`agreement.notApplicable`.
- `src/components/manager/AgreementCard.tsx` — **modify** — read-only accepted card.
- `src/app/api/agreements/route.ts` — **modify** — GET-only (remove POST).
- `src/app/api/agreements/download/route.ts` (+ `__tests__`) — **delete**.
- `src/app/api/agreements/accept/route.ts` — **delete**.
- `src/lib/email/booking-confirmation.ts` — **modify** — drop `agreementPdf` + attachment.
- `src/lib/agreements/generate-pdf.ts` — **delete** (Task 9).
- `src/components/marketing/PricingContent.tsx` — **modify** — reframe bullet, move to Free.
- `CLAUDE.md`, `docs/architecture.html` — **modify** (Task 9).

---

## Task 1: `composeStayTerms` + standard terms text

**Files:**
- Modify: `src/lib/agreements/templates.ts`
- Create: `src/lib/agreements/compose-terms.ts`
- Test: `src/lib/agreements/__tests__/compose-terms.test.ts`

- [ ] **Step 1: Add `STAY_TERMS` + `STAY_TERMS_LABELS` to `templates.ts`**

At the TOP of `src/lib/agreements/templates.ts` add the import and the two new exports (leave the existing `export const DEFAULT_TEMPLATES` untouched below them):

```ts
import type { Locale } from "@/lib/i18n/translations";

/** Standard "stay terms" clause block — hospitality service terms, NOT a
 *  "locazione" contract. Plain text, no interpolation. The host can override
 *  this block via property.settings.agreement_template. */
export const STAY_TERMS: Record<Locale, string> = {
  en: `STAY TERMS

1. The Guest agrees to comply with the house rules of the property.
2. The accommodation is provided in a clean and habitable condition. The Guest agrees to leave it in the same condition.
3. The Host is not responsible for loss of or damage to the Guest's personal belongings.
4. The Guest shall not sublet the accommodation nor allow more persons than agreed to stay.
5. Noise and disturbance to neighbours is not permitted, especially between 10:00 PM and 8:00 AM.
6. Smoking is not permitted inside the property unless otherwise stated.
7. The Guest is liable for any damage caused to the accommodation during the stay.`,

  it: `TERMINI DEL SOGGIORNO

1. L'Ospite si impegna a rispettare le regole della struttura.
2. L'alloggio viene consegnato in condizioni pulite e abitabili. L'Ospite si impegna a restituirlo nelle stesse condizioni.
3. L'Ospitante non è responsabile per perdita o danni agli effetti personali dell'Ospite.
4. L'Ospite non può subaffittare l'alloggio né permettere la permanenza di persone in numero superiore a quello concordato.
5. Non sono consentiti rumori e disturbi al vicinato, in particolare tra le 22:00 e le 8:00.
6. È vietato fumare all'interno della struttura, salvo diversa indicazione.
7. L'Ospite è responsabile per eventuali danni causati all'alloggio durante il soggiorno.`,

  de: `AUFENTHALTSBEDINGUNGEN

1. Der Gast verpflichtet sich, die Hausordnung der Unterkunft einzuhalten.
2. Die Unterkunft wird in sauberem und bewohnbarem Zustand übergeben. Der Gast verpflichtet sich, sie im gleichen Zustand zu hinterlassen.
3. Der Gastgeber haftet nicht für den Verlust oder die Beschädigung persönlicher Gegenstände des Gastes.
4. Der Gast darf die Unterkunft nicht untervermieten oder mehr Personen als vereinbart beherbergen.
5. Lärm und Störungen der Nachbarn sind nicht gestattet, insbesondere zwischen 22:00 und 8:00 Uhr.
6. Das Rauchen innerhalb der Unterkunft ist nicht gestattet, sofern nicht anders angegeben.
7. Der Gast haftet für alle während des Aufenthalts an der Unterkunft verursachten Schäden.`,

  fr: `CONDITIONS DU SÉJOUR

1. Le Client s'engage à respecter le règlement intérieur de la propriété.
2. Le logement est remis en état propre et habitable. Le Client s'engage à le restituer dans le même état.
3. L'Hôte n'est pas responsable de la perte ou des dommages aux effets personnels du Client.
4. Le Client ne peut sous-louer le logement ni permettre le séjour de personnes en nombre supérieur à celui convenu.
5. Les nuisances sonores et les troubles du voisinage sont interdits, en particulier entre 22h00 et 8h00.
6. Il est interdit de fumer à l'intérieur de la propriété, sauf indication contraire.
7. Le Client est responsable de tout dommage causé au logement pendant le séjour.`,
};

/** Localized section headers for the appended house-rules / cancellation blocks. */
export const STAY_TERMS_LABELS: Record<Locale, { houseRules: string; cancellation: string }> = {
  en: { houseRules: "HOUSE RULES", cancellation: "CANCELLATION POLICY" },
  it: { houseRules: "REGOLE DELLA CASA", cancellation: "POLITICA DI CANCELLAZIONE" },
  de: { houseRules: "HAUSORDNUNG", cancellation: "STORNIERUNGSBEDINGUNGEN" },
  fr: { houseRules: "RÈGLEMENT INTÉRIEUR", cancellation: "POLITIQUE D'ANNULATION" },
};
```

- [ ] **Step 2: Write the failing test** `src/lib/agreements/__tests__/compose-terms.test.ts`

```ts
import { describe, it, expect } from "vitest";
import { composeStayTerms } from "../compose-terms";

describe("composeStayTerms", () => {
  it("composes standard terms + house rules + cancellation with localized headers", () => {
    const out = composeStayTerms({
      locale: "it",
      houseRules: "Niente feste",
      cancellationText: "Rimborso completo fino a 48h prima",
    });
    expect(out).toContain("TERMINI DEL SOGGIORNO");
    expect(out).toContain("REGOLE DELLA CASA\nNiente feste");
    expect(out).toContain("POLITICA DI CANCELLAZIONE\nRimborso completo fino a 48h prima");
  });

  it("uses the host override in place of the standard clause block", () => {
    const out = composeStayTerms({ locale: "en", override: "MY CUSTOM TERMS", houseRules: "No pets" });
    expect(out).toContain("MY CUSTOM TERMS");
    expect(out).not.toContain("STAY TERMS");
    expect(out).toContain("HOUSE RULES\nNo pets");
  });

  it("omits empty sections", () => {
    const out = composeStayTerms({ locale: "en" });
    expect(out).toContain("STAY TERMS");
    expect(out).not.toContain("HOUSE RULES");
    expect(out).not.toContain("CANCELLATION POLICY");
  });

  it("falls back to en for an unknown locale", () => {
    const out = composeStayTerms({ locale: "es" as never });
    expect(out).toContain("STAY TERMS");
  });
});
```

- [ ] **Step 3: Run, confirm RED.** `npx vitest run src/lib/agreements/__tests__/compose-terms.test.ts`

- [ ] **Step 4: Create `src/lib/agreements/compose-terms.ts`**

```ts
import type { Locale } from "@/lib/i18n/translations";
import { STAY_TERMS, STAY_TERMS_LABELS } from "./templates";

const LOCALES: Locale[] = ["en", "it", "de", "fr"];

export interface ComposeTermsInput {
  locale: Locale;
  /** property.settings.houseRules */
  houseRules?: string | null;
  /** pre-rendered cancellation summary (e.g. describePolicy(...).join(" · ")) */
  cancellationText?: string | null;
  /** property.settings.agreement_template — replaces the standard clause block */
  override?: string | null;
}

/**
 * Build the localized "Termini del soggiorno" text the guest accepts and that
 * we snapshot at acceptance time. Pure — safe to import on client and server.
 */
export function composeStayTerms(input: ComposeTermsInput): string {
  const locale: Locale = LOCALES.includes(input.locale) ? input.locale : "en";
  const labels = STAY_TERMS_LABELS[locale];
  const base = input.override && input.override.trim() ? input.override.trim() : STAY_TERMS[locale];
  const sections: string[] = [base];
  if (input.houseRules && input.houseRules.trim()) {
    sections.push(`${labels.houseRules}\n${input.houseRules.trim()}`);
  }
  if (input.cancellationText && input.cancellationText.trim()) {
    sections.push(`${labels.cancellation}\n${input.cancellationText.trim()}`);
  }
  return sections.join("\n\n");
}
```

- [ ] **Step 5: Run, confirm GREEN.** `npx vitest run src/lib/agreements/__tests__/compose-terms.test.ts` → 4 pass. `npx tsc --noEmit` clean.

- [ ] **Step 6: Commit**

```bash
git add src/lib/agreements/templates.ts src/lib/agreements/compose-terms.ts src/lib/agreements/__tests__/compose-terms.test.ts
git commit -m "feat(agreements): composeStayTerms + standard stay-terms text"
```

---

## Task 2: Record acceptance server-side in `submitBooking`

**Files:**
- Modify: `src/lib/validations.ts` (`guestBookingSchema`, ~line 199)
- Modify: `src/app/api/bookings/route.ts`
- Modify: `src/lib/actions/booking.ts`
- Test: `src/lib/actions/__tests__/booking.test.ts`

- [ ] **Step 1: Add `terms_accepted` to `guestBookingSchema`**

In `src/lib/validations.ts`, inside the `guestBookingSchema = z.object({ ... })`, add after the `payMethod` line:

```ts
  // Stay-terms acceptance — the widget blocks pay until ticked; recorded
  // server-side as a rental_agreements row (status=accepted, method=widget).
  terms_accepted: z.boolean().optional().default(false),
```

- [ ] **Step 2: Thread `terms_accepted` + IP + user-agent through the route**

In `src/app/api/bookings/route.ts`, the `submitBooking({...})` call currently passes `room_id … additional_guests`. Add three fields to that object:

```ts
    const result = await submitBooking({
      room_id: parsed.data.room_id,
      check_in: parsed.data.check_in,
      check_out: parsed.data.check_out,
      guest: parsed.data.guest,
      extras: parsed.data.extras,
      total: parsed.data.total,
      payMethod: parsed.data.payMethod,
      group_ref: parsed.data.group_ref,
      expected_arrival_time: parsed.data.expected_arrival_time,
      late_checkin_fee: parsed.data.late_checkin_fee,
      additional_guests: parsed.data.additional_guests,
      terms_accepted: parsed.data.terms_accepted,
      client_ip: ip,
      client_user_agent: request.headers.get("user-agent")?.slice(0, 500),
    });
```

(`ip` already exists above for rate limiting.)

- [ ] **Step 3: Extend the `submitBooking` signature**

In `src/lib/actions/booking.ts`, in the `data: { ... }` parameter type, add after `additional_guests?: Array<...>;` (end of the type, before the closing `}`):

```ts
  // Stay-terms acceptance (widget-only path).
  terms_accepted?: boolean;
  client_ip?: string;
  client_user_agent?: string;
```

- [ ] **Step 4: Swap imports**

In `src/lib/actions/booking.ts` replace:

```ts
import { generateAgreementPdf } from "@/lib/agreements/generate-pdf";
import { DEFAULT_TEMPLATES } from "@/lib/agreements/templates";
```

with:

```ts
import { composeStayTerms } from "@/lib/agreements/compose-terms";
import { describePolicy } from "@/lib/cancellation-policy";
```

(`readPolicy` is already imported; `cancellationSnapshot` is already computed in the function.)

- [ ] **Step 5: Replace the PDF-generation block with the acceptance upsert**

Find the block in `submitBooking` (the `// Generate rental agreement PDF` section):

```ts
  // Generate rental agreement PDF
  let agreementPdf: Buffer | undefined;
  try {
    const template = DEFAULT_TEMPLATES[("en" as string)] || DEFAULT_TEMPLATES.en;
    agreementPdf = await generateAgreementPdf({
      propertyName: property.name,
      propertyAddress: property.address,
      guestName: data.guest.name,
      guestEmail: data.guest.email,
      roomName: roomDetails?.name || "Room",
      checkIn: data.check_in,
      checkOut: data.check_out,
      nights,
      total: serverTotal,
      bookingRef: bookingRef,
      agreementText: template,
    });
  } catch {
    // PDF failure should not block booking
  }
```

Replace it with:

```ts
  // Record stay-terms acceptance (replaces the old auto-generated PDF).
  // Widget-only path; the pay button is gated on the guest ticking the box,
  // so terms_accepted is expected true. Best-effort: a failure here must
  // never block a booking that already succeeded.
  if (data.terms_accepted) {
    try {
      const settingsObj = property.settings as Record<string, unknown>;
      const houseRules = typeof settingsObj.houseRules === "string" ? settingsObj.houseRules : null;
      const override = typeof settingsObj.agreement_template === "string" ? settingsObj.agreement_template : null;
      const cancellationText = describePolicy(cancellationSnapshot, data.check_in).join(" · ");
      const snapshot = composeStayTerms({
        locale: guestLanguage,
        houseRules,
        cancellationText,
        override,
      });
      await supabaseAdmin
        .from("rental_agreements")
        .upsert(
          {
            booking_id: bookingId,
            property_id: property.id,
            template_snapshot: snapshot,
            status: "accepted",
            accepted_at: new Date().toISOString(),
            accepted_ip: data.client_ip ?? null,
            accepted_user_agent: data.client_user_agent ?? null,
            accepted_method: "widget",
            pdf_url: null,
          },
          { onConflict: "booking_id" },
        );
    } catch (err) {
      console.error("[submitBooking] terms acceptance write failed:", err);
    }
  }
```

**Important ordering note:** the snapshot uses `guestLanguage`, which is computed lower down in the current code. MOVE the `guestLanguage` computation (the `type GuestLang …` + `const rawGuestLang …` + `const guestLanguage: GuestLang = …` lines) to ABOVE this new block so it is in scope. (It is currently defined just before the `sendBookingConfirmation` call — relocate those three statements up to just after `roomDetails` is fetched.)

- [ ] **Step 6: Remove the email attachment of the PDF**

In the `sendBookingConfirmation({ ... })` call, delete the line:

```ts
      agreementPdf,
```

- [ ] **Step 7: Add the acceptance assertion to the existing booking test**

Open `src/lib/actions/__tests__/booking.test.ts`, read its admin-client mock, and add a test that mirrors the existing mock style. The assertion target: when `submitBooking` is called with `terms_accepted: true`, the admin client receives an `upsert` on `rental_agreements` with `status: "accepted"`, `accepted_method: "widget"`, a non-empty `template_snapshot`, and `pdf_url: null`. Capture the upsert by extending the existing `from()` mock so `from("rental_agreements")` returns `{ upsert: vi.fn().mockResolvedValue({ error: null }) }` and assert it was called with an object matching:

```ts
expect.objectContaining({
  status: "accepted",
  accepted_method: "widget",
  pdf_url: null,
  template_snapshot: expect.stringContaining("STAY TERMS"),
})
```

Add a second case: when the `rental_agreements` upsert rejects, `submitBooking` still resolves with a `bookingRef` (the booking is not failed). Follow the file's existing arrange/act/assert pattern and mocks (do not introduce a new mocking style).

- [ ] **Step 8: Run tests** — `npx vitest run src/lib/actions/__tests__/booking.test.ts` → green. `npx tsc --noEmit` clean.

- [ ] **Step 9: Commit**

```bash
git add src/lib/validations.ts src/app/api/bookings/route.ts src/lib/actions/booking.ts src/lib/actions/__tests__/booking.test.ts
git commit -m "feat(booking): record stay-terms acceptance in submitBooking"
```

---

## Task 3: Delete the agreement block in the Stripe checkout-session handler

**Files:**
- Modify: `src/lib/stripe/process-checkout-session.ts`
- Modify: `src/app/api/stripe/webhook/__tests__/route.test.ts`

The booking (and now its acceptance row) is created by `submitBooking` BEFORE Stripe checkout, so the webhook no longer needs to generate anything agreement-related.

- [ ] **Step 1: Remove the agreement generation block**

In `src/lib/stripe/process-checkout-session.ts`, delete the entire `// Auto-generate rental agreement PDF` try/catch block inside `after(async () => { ... })` (the block starting `try { const { data: agrBooking } = …` and ending with its `catch (agrErr) { … }`). Leave the payment-receipt email block above it intact. Also update the file-header comment line `* - Deferred receipt email + rental agreement PDF (via after())` → `* - Deferred receipt email (via after())`, and the inline comment `receipt email + PDF can` → `receipt email can`.

- [ ] **Step 2: Drop the agreement mocks/assertions from the webhook test**

In `src/app/api/stripe/webhook/__tests__/route.test.ts`, remove the `vi.mock("@/lib/agreements/generate-pdf", …)` and `vi.mock("@/lib/agreements/templates", …)` blocks (around lines 40 and 44) and any assertion that the webhook generates an agreement / uploads a PDF / inserts into `rental_agreements`. Keep all payment/receipt assertions.

- [ ] **Step 3: Verify** — `npx vitest run src/app/api/stripe/webhook` → green. `npx tsc --noEmit` clean. `grep -n "agreement\|generateAgreementPdf\|rental_agreements" src/lib/stripe/process-checkout-session.ts` → no matches.

- [ ] **Step 4: Commit**

```bash
git add src/lib/stripe/process-checkout-session.ts src/app/api/stripe/webhook/__tests__/route.test.ts
git commit -m "chore(stripe): drop rental-agreement PDF generation from checkout webhook"
```

---

## Task 4: Widget — checkbox, terms display, mandatory gate

**Files:**
- Modify: `src/app/api/property/public/route.ts`
- Modify: `src/components/booking-widget/WidgetDataProvider.tsx`
- Modify: `src/components/booking-widget/store.ts`
- Modify: `src/components/booking-widget/steps/ReviewStep.tsx`
- Modify: `src/lib/i18n/translations.ts`

- [ ] **Step 1: Expose house rules + override on the public property endpoint**

In `src/app/api/property/public/route.ts`, in the returned JSON object (after the `default_language:` line), add:

```ts
    // Guest-facing stay terms inputs (for the widget's terms checkbox).
    house_rules: typeof settings.houseRules === "string" ? settings.houseRules : null,
    agreement_template: typeof settings.agreement_template === "string" ? settings.agreement_template : null,
```

- [ ] **Step 2: Surface them in `WidgetDataProvider`**

In `src/components/booking-widget/WidgetDataProvider.tsx`:

(a) Add to the `WidgetDataContextType` interface (after `propertyLocale: Locale | null;`):
```ts
  /** property.settings.houseRules — shown in the terms checkbox disclosure. */
  houseRules: string | null;
  /** property.settings.agreement_template — host override of the standard terms. */
  agreementTemplate: string | null;
```

(b) Add to the default context object (after `propertyLocale: null,` — match the existing default block):
```ts
  houseRules: null,
  agreementTemplate: null,
```

(c) Add state (after `const [propertyLocale, setPropertyLocale] = useState<Locale | null>(null);`):
```ts
  const [houseRules, setHouseRules] = useState<string | null>(null);
  const [agreementTemplate, setAgreementTemplate] = useState<string | null>(null);
```

(d) Extend the `prop` destructure type (the long inline type on the `const prop = propData as {…}` line) with:
```ts
 house_rules?: string | null; agreement_template?: string | null;
```
and set them just after `setPropertyLocale(asLocale(prop?.default_language));`:
```ts
      setHouseRules(typeof prop?.house_rules === "string" ? prop.house_rules : null);
      setAgreementTemplate(typeof prop?.agreement_template === "string" ? prop.agreement_template : null);
```

(e) Add `houseRules, agreementTemplate` to the `<WidgetDataContext.Provider value={{ … }}>` object.

- [ ] **Step 3: Add `termsAccepted` to the store**

In `src/components/booking-widget/store.ts`:

(a) In `interface BookingState` (near `marketingConsent`/`bookingId`), add:
```ts
  termsAccepted: boolean;
  setTermsAccepted: (v: boolean) => void;
```

(b) In the store initializer, near `setMarketingConsent: (v) => set({ marketingConsent: v }),` add:
```ts
  termsAccepted: false,
  setTermsAccepted: (v) => set({ termsAccepted: v }),
```

(c) In `confirmBooking`, in each payload object (the `s.selectedRooms.map((room) => ({ … }))`), add after `payMethod: s.paymentMethod ?? "card",`:
```ts
      terms_accepted: s.termsAccepted,
```

(d) In the `reset`/clear action that sets `bookingId: null` (around line 463), also reset `termsAccepted: false,` so a new booking starts unticked.

- [ ] **Step 4: Add the i18n keys**

In `src/lib/i18n/translations.ts`, add these keys (locate the `widget.review.*` group and add alongside it; add the key names to the `TranslationKey` union if the file maintains one, following the existing pattern for `widget.review.*`):

```ts
"widget.review.termsTitle": { en: "Stay terms", it: "Termini del soggiorno", de: "Aufenthaltsbedingungen", fr: "Conditions du séjour" },
"widget.review.termsAcceptLabel": { en: "I accept the house rules, stay terms and cancellation policy", it: "Accetto le regole della casa, i termini del soggiorno e la politica di cancellazione", de: "Ich akzeptiere die Hausordnung, die Aufenthaltsbedingungen und die Stornierungsbedingungen", fr: "J'accepte le règlement intérieur, les conditions du séjour et la politique d'annulation" },
"widget.review.termsRead": { en: "Read", it: "Leggi", de: "Lesen", fr: "Lire" },
"widget.review.termsHide": { en: "Hide", it: "Nascondi", de: "Ausblenden", fr: "Masquer" },
```

(Match the exact object shape the surrounding entries use — if the file stores translations as `key: { en, it, de, fr }`, use that; if it uses per-locale maps, add the key to each locale map.)

- [ ] **Step 5: Add the checkbox + expandable terms to `ReviewStep` and gate the pay button**

In `src/components/booking-widget/steps/ReviewStep.tsx`:

(a) Add imports:
```ts
import { Checkbox } from "@/components/ui/checkbox";
import { composeStayTerms } from "@/lib/agreements/compose-terms";
import { describePolicy } from "@/lib/cancellation-policy";
```

(b) Pull the new widget-data fields — extend the existing `useWidgetData()` destructure to include `houseRules, agreementTemplate` (and `cancellationPolicy` is already destructured).

(c) Add local state near the top of the component body (after the existing `const { ... } = useWidgetData();`):
```ts
  const [termsAccepted, setLocalTermsAccepted] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const setTermsAccepted = useBookingStore((s) => s.setTermsAccepted);
```
And keep the store in sync — when the checkbox toggles, set both local + store (see (e)).

(d) Compute the displayed terms text (place after `nights`/`checkIn` are available, before the return):
```ts
  const cancellationText = cancellationPolicy && checkIn
    ? describePolicy(cancellationPolicy, localISODate(checkIn)).join(" · ")
    : "";
  const termsText = composeStayTerms({
    locale,
    houseRules,
    cancellationText,
    override: agreementTemplate,
  });
```
(`locale` comes from the existing `useWidgetLocale()` usage in this file. If the existing local variable is named differently, reuse it.)

(e) In the bottom bar (the non-demo branch, just ABOVE the `<Button … onClick={handlePay}>`), insert:
```tsx
        <div className="space-y-1.5">
          <label className="flex items-start gap-2 text-sm text-foreground">
            <Checkbox
              checked={termsAccepted}
              onCheckedChange={(v) => {
                const next = v === true;
                setLocalTermsAccepted(next);
                setTermsAccepted(next);
              }}
              className="mt-0.5"
            />
            <span>{translate("widget.review.termsAcceptLabel", locale)}</span>
          </label>
          <button
            type="button"
            onClick={() => setTermsOpen((o) => !o)}
            className="text-xs text-muted-foreground underline underline-offset-2"
          >
            {translate(termsOpen ? "widget.review.termsHide" : "widget.review.termsRead", locale)}
          </button>
          {termsOpen && (
            <pre className="whitespace-pre-wrap rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground max-h-48 overflow-auto font-sans">
              {termsText}
            </pre>
          )}
        </div>
```

(f) Gate the pay button — change its `disabled={isProcessing}` to:
```tsx
            disabled={isProcessing || !termsAccepted}
```

- [ ] **Step 6: Verify** — `npx tsc --noEmit` clean; `npx eslint src/components/booking-widget/steps/ReviewStep.tsx src/components/booking-widget/store.ts src/components/booking-widget/WidgetDataProvider.tsx src/app/api/property/public/route.ts` clean. Manual (later, in `pnpm dev`): the pay button is disabled until the box is ticked; "Leggi" expands the composed terms.

- [ ] **Step 7: Commit**

```bash
git add src/app/api/property/public/route.ts src/components/booking-widget/WidgetDataProvider.tsx src/components/booking-widget/store.ts src/components/booking-widget/steps/ReviewStep.tsx src/lib/i18n/translations.ts
git commit -m "feat(widget): mandatory stay-terms acceptance checkbox"
```

---

## Task 5: Manager — read-only AgreementCard

**Files:**
- Modify: `src/components/manager/AgreementCard.tsx`
- Modify: `src/lib/i18n/translations.ts`

- [ ] **Step 1: Add manager i18n keys**

In `src/lib/i18n/translations.ts`, add alongside the existing `agreement.*` keys:

```ts
"agreement.viewText": { en: "View text", it: "Vedi testo", de: "Text ansehen", fr: "Voir le texte" },
"agreement.stayTerms": { en: "Stay terms", it: "Termini del soggiorno", de: "Aufenthaltsbedingungen", fr: "Conditions du séjour" },
```

- [ ] **Step 2: Rewrite `AgreementCard.tsx` as read-only**

Replace the whole file with:

```tsx
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, Check } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

interface Agreement {
  id: string;
  status: "pending" | "accepted" | "expired";
  template_snapshot: string | null;
  accepted_at: string | null;
  accepted_method: string | null;
  accepted_ip: string | null;
  created_at: string;
}

export function AgreementCard({ bookingId }: { bookingId: string }) {
  const { t } = useI18n();
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [loading, setLoading] = useState(true);
  const [showText, setShowText] = useState(false);

  useEffect(() => {
    fetch(`/api/agreements?bookingId=${bookingId}`)
      .then((r) => (r.status === 404 ? null : r.json()))
      .then((data) => {
        if (data && !data.error) setAgreement(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [bookingId]);

  // No acceptance row → manual/OTA booking (no widget terms flow). Render nothing.
  if (loading || !agreement || agreement.status !== "accepted") return null;

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileText size={20} className="text-primary" />
            <p className="text-sm font-medium text-foreground">{t("agreement.stayTerms")}</p>
          </div>
          <Badge variant="default" className="flex items-center gap-1">
            <Check size={12} />
            {t("agreement.accepted")}
          </Badge>
        </div>

        <div className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3 space-y-1">
          {agreement.accepted_at && (
            <p>{t("agreement.acceptedAt")}: {new Date(agreement.accepted_at).toLocaleString("en-GB")}</p>
          )}
          {agreement.accepted_ip && <p>IP: {agreement.accepted_ip}</p>}
        </div>

        {agreement.template_snapshot && (
          <>
            <button
              type="button"
              onClick={() => setShowText((s) => !s)}
              className="text-xs text-muted-foreground underline underline-offset-2"
            >
              {t("agreement.viewText")}
            </button>
            {showText && (
              <pre className="whitespace-pre-wrap rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground max-h-64 overflow-auto font-sans">
                {agreement.template_snapshot}
              </pre>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 3: Verify** — `npx tsc --noEmit` clean; `npx eslint src/components/manager/AgreementCard.tsx` clean. Confirm `src/app/manager/bookings/[id]/page.tsx` still imports/renders `<AgreementCard bookingId=… />` (unchanged).

- [ ] **Step 4: Commit**

```bash
git add src/components/manager/AgreementCard.tsx src/lib/i18n/translations.ts
git commit -m "feat(manager): read-only stay-terms acceptance card"
```

---

## Task 6: Routes cleanup — GET-only agreements, delete download + accept

**Files:**
- Modify: `src/app/api/agreements/route.ts`
- Delete: `src/app/api/agreements/download/route.ts` (+ `__tests__/route.test.ts`)
- Delete: `src/app/api/agreements/accept/route.ts`

- [ ] **Step 1: Make the agreements route GET-only**

In `src/app/api/agreements/route.ts`, delete the entire `export async function POST(request: NextRequest) { … }` (the generate handler) and remove the now-unused imports `generateAgreementPdf` and `DEFAULT_TEMPLATES`. Keep `GET`, `resolveBookingProperty`, and their imports.

- [ ] **Step 2: Delete the dead routes**

```bash
git rm src/app/api/agreements/download/route.ts src/app/api/agreements/download/__tests__/route.test.ts src/app/api/agreements/accept/route.ts
```

- [ ] **Step 3: Grep for dangling references**

```bash
grep -rn "agreements/download\|agreements/accept\|/api/agreements\",\|method: \"POST\"" src/components/manager/AgreementCard.tsx
grep -rn "agreements/download\|agreements/accept" src/
```
The first confirms `AgreementCard` no longer calls POST/download (Task 5 removed them). The second must return no source references (only this plan/docs). Fix any straggler.

- [ ] **Step 4: Verify** — clear stale Next types then typecheck: `rm -rf .next/dev/types .next/types && npx tsc --noEmit` clean. `npx vitest run src/app/api/agreements` green (only the GET path remains, if tested).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore(agreements): GET-only route; remove download + accept endpoints"
```

---

## Task 7: Email — drop the agreement PDF attachment

**Files:**
- Modify: `src/lib/email/booking-confirmation.ts`

- [ ] **Step 1: Remove the param and attachment**

In `src/lib/email/booking-confirmation.ts`:
- In `interface BookingEmailData`, delete `agreementPdf?: Buffer;` (~line 244).
- Replace the attachment construction (~lines 437-438):
```ts
  const attachments = data.agreementPdf
    ? [{ filename: `rental-agreement-${data.bookingRef}.pdf`, content: data.agreementPdf }]
    : [];
```
with:
```ts
  const attachments: { filename: string; content: Buffer }[] = [];
```
(Leave the `attachments,` field in the send call — it's now always empty.)

- [ ] **Step 2: Verify** — `npx tsc --noEmit` clean. `grep -n "agreementPdf" src/` → no matches. `npx vitest run src/lib/email` (if email tests exist) green.

- [ ] **Step 3: Commit**

```bash
git add src/lib/email/booking-confirmation.ts
git commit -m "chore(email): drop rental-agreement PDF attachment from confirmation"
```

---

## Task 8: Marketing — reframe the bullet, move to Free

**Files:**
- Modify: `src/components/marketing/PricingContent.tsx` (lines ~99 and ~206)

- [ ] **Step 1: Update the EN matrix row (~line 99)**

Replace:
```ts
            { name: "Auto rental agreement", free: "—", pro: "✓", business: "✓" },
```
with:
```ts
            { name: "Digital house-rules & terms acceptance", free: "✓", pro: "✓", business: "✓" },
```

- [ ] **Step 2: Update the IT matrix row (~line 206)**

Replace:
```ts
            { name: "Contratto di locazione automatico", free: "—", pro: "✓", business: "✓" },
```
with:
```ts
            { name: "Accettazione digitale regole & termini", free: "✓", pro: "✓", business: "✓" },
```

- [ ] **Step 3: Check for DE/FR matrices**

```bash
grep -n "rental agreement\|locazione\|Mietvertrag\|location automatique\|agreement" src/components/marketing/PricingContent.tsx
```
If DE/FR rows exist, update them analogously (`Digitale Hausordnung & AGB-Zustimmung` / `Acceptation numérique du règlement & conditions`, all `✓`). If none, skip.

- [ ] **Step 4: Verify** — `npx tsc --noEmit` clean; `npx eslint src/components/marketing/PricingContent.tsx` clean.

- [ ] **Step 5: Commit**

```bash
git add src/components/marketing/PricingContent.tsx
git commit -m "chore(marketing): reframe agreement bullet as terms acceptance (all plans)"
```

---

## Task 9: Final cleanup + docs

**Files:**
- Delete: `src/lib/agreements/generate-pdf.ts`
- Modify: `src/lib/agreements/templates.ts` (remove `DEFAULT_TEMPLATES`)
- Modify: `CLAUDE.md`, `docs/architecture.html`

- [ ] **Step 1: Confirm nothing still imports the dead exports**

```bash
grep -rn "generate-pdf\|generateAgreementPdf\|DEFAULT_TEMPLATES" src/
```
Expected: no matches (Tasks 2, 3, 6 removed every consumer). If any remain, fix before deleting.

- [ ] **Step 2: Delete the PDF generator + drop `DEFAULT_TEMPLATES`**

```bash
git rm src/lib/agreements/generate-pdf.ts
```
In `src/lib/agreements/templates.ts`, delete the entire `export const DEFAULT_TEMPLATES: Record<string, string> = { … };` block (keep `STAY_TERMS`, `STAY_TERMS_LABELS`, and the `Locale` import).

- [ ] **Step 3: Full suite + typecheck + lint**

```bash
rm -rf .next/dev/types .next/types
npx vitest run && npx tsc --noEmit && npx eslint src/lib/agreements src/lib/actions src/components/booking-widget src/components/manager/AgreementCard.tsx
```
Expected: all green.

- [ ] **Step 4: Docs**

In `CLAUDE.md`, add a bullet to the current session log: the auto-generated "contratto di locazione" PDF was replaced by an in-flow, mandatory "Termini del soggiorno" acceptance in the direct widget (checkbox blocks pay; recorded as a `rental_agreements` row with `status=accepted, method=widget, template_snapshot` + IP/UA; no PDF, no email attachment, no migration; `pdf_url` deprecated in place). Removed `generate-pdf.ts`, `DEFAULT_TEMPLATES`, `POST /api/agreements`, `/api/agreements/download`, `/api/agreements/accept`, and the checkout-webhook agreement block. Marketing bullet reframed to "Accettazione digitale regole & termini" and moved to all plans (Free included). Rationale: a B&B is a hospitality service, not a *locazione* — the old framing was inaccurate; Airbnb/Booking use a click-accept of house rules + terms + cancellation, which is the right model for direct bookings.

In `docs/architecture.html`: remove the `POST /api/agreements` (generate), `/api/agreements/download`, and `/api/agreements/accept` nodes/edges if present; update the agreements node desc to "GET-only status read; acceptance recorded inline at booking via submitBooking"; remove any "rental agreement PDF" mention from the booking-confirmation/email and Stripe-webhook node descriptions. Open the file to verify rendered output before committing.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore(agreements): remove PDF generator + legacy templates; docs"
```

---

## Self-Review notes (author)

- **Spec coverage:** composeStayTerms + standard text → T1; mandatory checkbox + display + gate → T4; server acceptance record (reuse table, no migration) → T2; remove checkout PDF block → T3; manager read-only card → T5; route removals → T6; email attachment removal → T7; marketing reframe → Free → T8; delete generator + docs → T9. All spec sections covered.
- **One-write-point refinement vs spec:** the spec described two server write points; implementation confirmed `submitBooking` runs for *every* widget pay path (card included, because `confirmBooking` runs before Stripe), so acceptance is written once in `submitBooking` and the checkout-webhook block is deleted (T3). Simpler + DRY; same outcome.
- **Type consistency:** `composeStayTerms({locale, houseRules, cancellationText, override})` defined T1, consumed identically in T2 (server) and T4 (widget). `STAY_TERMS`/`STAY_TERMS_LABELS` added T1, `DEFAULT_TEMPLATES` removed only in T9 after all consumers gone (T2/T3/T6). New schema field `terms_accepted` (T2) ↔ store payload `terms_accepted` (T4) ↔ `submitBooking` param (T2) — names match. `rental_agreements` columns used (`template_snapshot, status, accepted_at, accepted_ip, accepted_user_agent, accepted_method, pdf_url`) all exist in migration 022.
- **Green at each commit:** T1 adds without removing; consumers switched (T2/T3) before route POST removed (T6) before exports deleted (T9). Each task self-contained.
- **Verify-at-exec flags:** exact booking.test.ts mock shape (T7 step uses the existing pattern); the `Checkbox` DS import path; `useWidgetLocale` local variable name in ReviewStep; whether translations.ts maintains a `TranslationKey` union to extend; presence of DE/FR pricing matrices.
