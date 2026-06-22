# Conditional Phone OTP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the guest phone OTP from GuestInfoStep to ReviewStep and trigger it only for unpaid payment options (pay at property / bank transfer), for all plans; pay-now bookings rely on Stripe SCA.

**Architecture:** The OTP UI is extracted from `GuestInfoStep` into a reusable `PhoneVerifyInline` component mounted in `ReviewStep` when the guest picks an unpaid option. The widget threads a new `pay_option` field through `confirmBooking` → `/api/bookings` → `submitBooking`, which rejects unpaid bookings from unverified guests (defense in depth) unless Twilio is unavailable — in that case the existing email-verification cascade (booking `pending` + magic link) acts as fallback. The `phone_verification` plan gate is removed entirely.

**Tech Stack:** Next.js App Router, React, Zustand (widget store), Zod, Twilio Verify, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-06-06-conditional-phone-otp-design.md`

**Key existing facts (verified):**
- OTP currently lives in `src/components/booking-widget/steps/GuestInfoStep.tsx` (states `otpStage/otpCode/otpError/resendCooldown`, functions `sendOtp/skipOtp/checkOtp`, UI at lines 325–413). It is already **skippable** by the guest (`skipOtp`).
- `ReviewStep.tsx:87` holds `payOption: "now" | "at_property" | "bank_transfer"` as local state; unpaid paths call `/api/bookings/pending-method` AFTER booking creation — the server never sees the pay option at `submitBooking` time (store sends `payMethod: s.paymentMethod ?? "card"` always, `store.ts:391`).
- `submitBooking` (`src/lib/actions/booking.ts`) already reads `guest.phone_verified` / `guest.email_verified` (lines 404–423) for the email-verification cascade.
- `phone_verification` feature: `src/lib/plans/config.ts` lines 29 (union), 58 (pro), 82 (business), 112 (enterprise); surfaced via `src/app/api/property/public/route.ts:89` → `WidgetDataProvider` `phoneVerificationRequired`. No marketing-page mention exists (verified by grep).
- i18n: translations live in `src/lib/i18n/translations.ts`, params replaced manually via `.replace("{n}", …)`. Key `widget.guestInfo.skipPhoneVerify` (line 2048) becomes unused.
- Tests: `src/lib/actions/__tests__/booking.test.ts` (vitest, mocks via `vi.mock`), `src/components/booking-widget/__tests__/BookingWidget.test.tsx` (Testing Library pattern).

---

### Task 1: Twilio availability helper

**Files:**
- Modify: `src/lib/twilio.ts`
- Test: `src/lib/__tests__/twilio.test.ts` (create)

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/__tests__/twilio.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";

const ORIGINAL_ENV = { ...process.env };

describe("isTwilioVerifyConfigured", () => {
  beforeEach(() => {
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_VERIFY_SERVICE_SID;
  });
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("returns false when env vars are missing", async () => {
    const { isTwilioVerifyConfigured } = await import("../twilio");
    expect(isTwilioVerifyConfigured()).toBe(false);
  });

  it("returns true when all three env vars are set", async () => {
    process.env.TWILIO_ACCOUNT_SID = "ACxxx";
    process.env.TWILIO_AUTH_TOKEN = "token";
    process.env.TWILIO_VERIFY_SERVICE_SID = "VAxxx";
    const { isTwilioVerifyConfigured } = await import("../twilio");
    expect(isTwilioVerifyConfigured()).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/lib/__tests__/twilio.test.ts`
Expected: FAIL — `isTwilioVerifyConfigured` is not exported.

- [ ] **Step 3: Implement the helper**

Append to `src/lib/twilio.ts`:

```ts
/**
 * True when the full Twilio Verify config is present. Single definition of
 * "phone OTP is available" shared by the widget API routes and the
 * server-side unpaid-booking gate in submitBooking — keep them in sync by
 * never re-deriving this from env vars elsewhere.
 *
 * NOTE: reads env directly (not the cached client) so tests can toggle env
 * vars without module-cache invalidation.
 */
export function isTwilioVerifyConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_VERIFY_SERVICE_SID,
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/lib/__tests__/twilio.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/twilio.ts src/lib/__tests__/twilio.test.ts
git commit -m "feat(twilio): isTwilioVerifyConfigured shared availability helper"
```

---

### Task 2: i18n keys for the ReviewStep verification block

**Files:**
- Modify: `src/lib/i18n/translations.ts` (add new keys near the other `widget.review.*` keys; the file is a flat object of `"key": { en, it, de, fr }`)

- [ ] **Step 1: Add the keys**

Add these entries (adjacent to the existing `widget.review.*` block):

```ts
"widget.review.verifyPhone.title":      { en: "Verify your phone number", it: "Verifica il tuo numero di telefono", de: "Telefonnummer bestätigen", fr: "Vérifiez votre numéro de téléphone" },
"widget.review.verifyPhone.body":       { en: "To confirm without paying upfront, we need to verify your phone number.", it: "Per confermare senza pagamento anticipato dobbiamo verificare il tuo numero di telefono.", de: "Um ohne Vorauszahlung zu bestätigen, müssen wir deine Telefonnummer verifizieren.", fr: "Pour confirmer sans paiement anticipé, nous devons vérifier votre numéro de téléphone." },
"widget.review.verifyPhone.send":       { en: "Send code", it: "Invia codice", de: "Code senden", fr: "Envoyer le code" },
"widget.review.verifyPhone.sent":       { en: "Enter the 6-digit code we sent to {phone}", it: "Inserisci il codice a 6 cifre inviato a {phone}", de: "Gib den 6-stelligen Code ein, den wir an {phone} gesendet haben", fr: "Saisissez le code à 6 chiffres envoyé au {phone}" },
"widget.review.verifyPhone.verify":     { en: "Verify", it: "Verifica", de: "Bestätigen", fr: "Vérifier" },
"widget.review.verifyPhone.resend":     { en: "Resend code", it: "Reinvia codice", de: "Code erneut senden", fr: "Renvoyer le code" },
"widget.review.verifyPhone.resendIn":   { en: "Resend in {s}s", it: "Reinvia tra {s}s", de: "Erneut senden in {s}s", fr: "Renvoyer dans {s}s" },
"widget.review.verifyPhone.verified":   { en: "Phone verified", it: "Telefono verificato", de: "Telefon verifiziert", fr: "Téléphone vérifié" },
"widget.review.verifyPhone.unavailable":{ en: "SMS verification is temporarily unavailable. You can continue — we'll confirm your booking by email instead.", it: "La verifica via SMS non è al momento disponibile. Puoi continuare: confermeremo la prenotazione via email.", de: "Die SMS-Verifizierung ist vorübergehend nicht verfügbar. Du kannst fortfahren — wir bestätigen deine Buchung stattdessen per E-Mail.", fr: "La vérification par SMS est temporairement indisponible. Vous pouvez continuer : nous confirmerons votre réservation par e-mail." },
```

Do NOT remove `widget.guestInfo.skipPhoneVerify` yet — GuestInfoStep still references it until Task 6.

- [ ] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/lib/i18n/translations.ts
git commit -m "feat(i18n): ReviewStep phone-verification block keys (EN/IT/DE/FR)"
```

---

### Task 3: Extract `PhoneVerifyInline` component

**Files:**
- Create: `src/components/booking-widget/PhoneVerifyInline.tsx`
- Test: `src/components/booking-widget/__tests__/PhoneVerifyInline.test.tsx`

The component owns the full OTP lifecycle previously embedded in GuestInfoStep: returning-guest short-circuit, send, code entry (SMS autofill via `autoComplete="one-time-code"`), resend cooldown, dev-mode toast, Twilio-down detection.

- [ ] **Step 1: Write the failing tests**

```tsx
// src/components/booking-widget/__tests__/PhoneVerifyInline.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PhoneVerifyInline from "../PhoneVerifyInline";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

const baseProps = {
  phone: "+39 333 1234567",
  email: "mario@example.com",
  locale: "en" as const,
  onVerified: vi.fn(),
  onUnavailable: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PhoneVerifyInline", () => {
  it("short-circuits to onVerified for a returning verified guest", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (String(url).includes("/api/guests/check-verification")) {
        return jsonResponse({ phone_verified: true });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    render(<PhoneVerifyInline {...baseProps} />);
    await waitFor(() => expect(baseProps.onVerified).toHaveBeenCalled());
  });

  it("sends a code and verifies it", async () => {
    fetchMock.mockImplementation((url: string) => {
      const u = String(url);
      if (u.includes("check-verification")) return jsonResponse({ phone_verified: false });
      if (u.includes("/api/verify/phone/send")) return jsonResponse({ success: true });
      if (u.includes("/api/verify/phone/check")) return jsonResponse({ success: true });
      throw new Error(`unexpected fetch ${u}`);
    });
    const user = userEvent.setup();
    render(<PhoneVerifyInline {...baseProps} />);
    await user.click(await screen.findByRole("button", { name: /send code/i }));
    await user.type(await screen.findByLabelText(/6-digit verification code/i), "123456");
    await user.click(screen.getByRole("button", { name: /^verify$/i }));
    await waitFor(() => expect(baseProps.onVerified).toHaveBeenCalled());
  });

  it("calls onUnavailable when the send endpoint returns 503", async () => {
    fetchMock.mockImplementation((url: string) => {
      const u = String(url);
      if (u.includes("check-verification")) return jsonResponse({ phone_verified: false });
      if (u.includes("/api/verify/phone/send")) return jsonResponse({ error: "Phone verification unavailable" }, 503);
      throw new Error(`unexpected fetch ${u}`);
    });
    const user = userEvent.setup();
    render(<PhoneVerifyInline {...baseProps} />);
    await user.click(await screen.findByRole("button", { name: /send code/i }));
    await waitFor(() => expect(baseProps.onUnavailable).toHaveBeenCalled());
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run src/components/booking-widget/__tests__/PhoneVerifyInline.test.tsx`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement the component**

```tsx
// src/components/booking-widget/PhoneVerifyInline.tsx
"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { t as translate, type Locale } from "@/lib/i18n/translations";

const RESEND_COOLDOWN_SECONDS = 30;

type Props = {
  phone: string;
  email: string;
  locale: Locale;
  /** Verification confirmed (or guest already verified from a past booking). */
  onVerified: () => void;
  /** Twilio is down/unconfigured (send returned 503) — caller falls back to
   *  the email-verification path instead of blocking the booking. */
  onUnavailable: () => void;
};

/**
 * Inline phone-OTP block for the booking widget. Extracted from GuestInfoStep
 * (commit b857eefd UX wins preserved: resend cooldown, SMS autofill, returning-
 * guest skip). Mounted by ReviewStep only when the guest picks an unpaid
 * payment option — pay-now relies on Stripe SCA instead (see spec
 * 2026-06-06-conditional-phone-otp-design.md).
 */
export default function PhoneVerifyInline({ phone, email, locale, onVerified, onUnavailable }: Props) {
  const [stage, setStage] = useState<"checking-existing" | "idle" | "sending" | "code" | "verifying">("checking-existing");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

  // Returning-guest short-circuit: already phone-verified → zero friction.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/guests/check-verification?email=${encodeURIComponent(email)}`);
        if (!cancelled && res.ok) {
          const data = await res.json();
          if (data.phone_verified) {
            onVerified();
            return;
          }
        }
      } catch {
        // network error → fall through to manual flow
      }
      if (!cancelled) setStage("idle");
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  const sendCode = async () => {
    setError(null);
    setStage("sending");
    try {
      const res = await fetch("/api/verify/phone/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (res.status === 503) {
        // Twilio down in production — never block the funnel for an SMS
        // outage; the server falls back to email verification.
        onUnavailable();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Failed to send code");
      setStage("code");
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      if (data.dev_mode) toast.info("Dev mode: enter 000000 as the code");
    } catch (err) {
      setError((err as Error).message);
      setStage("idle");
    }
  };

  const checkCode = async () => {
    setError(null);
    setStage("verifying");
    try {
      const res = await fetch("/api/verify/phone/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code, email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid code");
      onVerified();
    } catch (err) {
      setError((err as Error).message);
      setStage("code");
    }
  };

  if (stage === "checking-existing") {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
        <Loader2 size={14} className="animate-spin shrink-0" />
        {tt("widget.review.verifyPhone.title")}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-muted/30 px-4 py-3 space-y-2">
      <div className="flex items-center gap-2">
        <ShieldCheck size={14} className="text-primary shrink-0" />
        <p className="text-sm text-foreground font-medium">
          {stage === "code" || stage === "verifying"
            ? tt("widget.review.verifyPhone.sent").replace("{phone}", phone)
            : tt("widget.review.verifyPhone.title")}
        </p>
      </div>

      {(stage === "idle" || stage === "sending") && (
        <>
          <p className="text-xs text-muted-foreground">{tt("widget.review.verifyPhone.body")}</p>
          <Button onClick={sendCode} disabled={stage === "sending"} className="rounded-xl" size="sm">
            {stage === "sending" ? <Loader2 size={14} className="animate-spin" /> : tt("widget.review.verifyPhone.send")}
          </Button>
        </>
      )}

      {(stage === "code" || stage === "verifying") && (
        <>
          <div className="flex gap-2">
            <Input
              autoFocus
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete="one-time-code"
              name="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              aria-label="6-digit verification code"
              className="h-11 rounded-xl text-center font-mono text-lg tracking-widest"
            />
            <Button
              onClick={checkCode}
              disabled={stage === "verifying" || code.length < 4}
              className="rounded-xl"
            >
              {stage === "verifying" ? <Loader2 size={14} className="animate-spin" /> : tt("widget.review.verifyPhone.verify")}
            </Button>
          </div>
          <button
            type="button"
            onClick={sendCode}
            disabled={resendCooldown > 0 || stage === "verifying"}
            className="text-xs text-muted-foreground hover:text-foreground underline disabled:opacity-50 disabled:no-underline disabled:cursor-not-allowed"
          >
            {resendCooldown > 0
              ? tt("widget.review.verifyPhone.resendIn").replace("{s}", String(resendCooldown))
              : tt("widget.review.verifyPhone.resend")}
          </button>
        </>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
```

DS check: only `Input`/`Button` DS components, no arbitrary Tailwind values, no `!` modifiers — classNames mirror the existing GuestInfoStep OTP block.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/components/booking-widget/__tests__/PhoneVerifyInline.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/components/booking-widget/PhoneVerifyInline.tsx src/components/booking-widget/__tests__/PhoneVerifyInline.test.tsx
git commit -m "feat(widget): extract PhoneVerifyInline OTP component"
```

---

### Task 4: Thread `pay_option` + `otp_unavailable` through payload, Zod, and store

**Files:**
- Modify: `src/lib/validations.ts` (around line 232, inside `guestBookingSchema`)
- Modify: `src/app/api/bookings/route.ts` (~line 42–58, the `submitBooking` call)
- Modify: `src/components/booking-widget/store.ts` (confirmBooking signature ~163 and implementation ~354)

- [ ] **Step 1: Zod schema**

In `src/lib/validations.ts`, next to `payMethod` (line 232), add:

```ts
  // Conditional OTP (spec 2026-06-06): which pay option the guest picked in
  // ReviewStep. Drives the server-side unpaid-booking verification gate.
  // Optional for backward compat (older widget bundles / manual bookings).
  pay_option: z.enum(["now", "at_property", "bank_transfer"]).optional(),
  // Client-observed Twilio outage (send returned 503). Worst-case abuse of
  // this flag degrades to the pre-2026-06 behaviour: pending booking +
  // email-verification link — never a confirmed booking.
  otp_unavailable: z.boolean().optional(),
```

- [ ] **Step 2: API route pass-through**

In `src/app/api/bookings/route.ts`, inside the `submitBooking({...})` call, add:

```ts
      pay_option: parsed.data.pay_option,
      otp_unavailable: parsed.data.otp_unavailable,
```

(This will not typecheck until Task 5 adds the fields to `submitBooking`'s signature — Tasks 4+5 land as one commit if the engineer prefers; otherwise stage this file but commit after Task 5.)

- [ ] **Step 3: Store**

In `src/components/booking-widget/store.ts`:

Type (line ~163):
```ts
  confirmBooking: (
    extrasData?: Array<{ id: string; name: string; price: number }>,
    locale?: "en" | "it" | "de" | "fr",
    opts?: { payOption?: "now" | "at_property" | "bank_transfer"; otpUnavailable?: boolean },
  ) => void;
```

Implementation (line ~354) — add the param and forward in each payload object (after `payMethod`):
```ts
  confirmBooking: async (extrasData?..., locale?..., opts?: { payOption?: "now" | "at_property" | "bank_transfer"; otpUnavailable?: boolean }) => {
    ...
      payMethod: s.paymentMethod ?? "card",
      pay_option: opts?.payOption,
      otp_unavailable: opts?.otpUnavailable,
    ...
```

- [ ] **Step 4: Typecheck**

Run: `pnpm typecheck`
Expected: PASS once Task 5 is in (see note above). If executing tasks strictly sequentially, defer the commit to the end of Task 5.

- [ ] **Step 5: Commit (joint with Task 5 if needed)**

```bash
git add src/lib/validations.ts src/app/api/bookings/route.ts src/components/booking-widget/store.ts
git commit -m "feat(booking): thread pay_option + otp_unavailable from widget to server"
```

---

### Task 5: Server-side enforcement in `submitBooking`

**Files:**
- Modify: `src/lib/actions/booking.ts` (signature ~line 40–73; gate after `findOrCreateGuest` ~line 131; comment block ~line 393–402)
- Test: `src/lib/actions/__tests__/booking.test.ts`

- [ ] **Step 1: Write the failing tests**

Add to `booking.test.ts`. The file already mocks `findOrCreateGuest` (`findOrCreateGuestMock`) and property lookup (`getPropertyByRoomIdMock`); follow the existing test pattern in that file for the mock return shapes (`propertyWith()`, guest objects). Add a Twilio mock at the top with the other `vi.mock` calls:

```ts
const isTwilioVerifyConfiguredMock = vi.fn(() => true);
vi.mock("@/lib/twilio", () => ({
  isTwilioVerifyConfigured: () => isTwilioVerifyConfiguredMock(),
}));
```

New describe block:

```ts
describe("unpaid-booking phone-verification gate", () => {
  it("rejects at_property booking from unverified guest when Twilio is configured", async () => {
    isTwilioVerifyConfiguredMock.mockReturnValue(true);
    getPropertyByRoomIdMock.mockResolvedValue(propertyWith({ settings: { allow_pay_at_property: true } }));
    findOrCreateGuestMock.mockResolvedValue({ id: "g1", email_verified: false, phone_verified: false });
    await expect(
      submitBooking({ ...BASE_REQUEST, pay_option: "at_property" }),
    ).rejects.toThrow(/phone verification/i);
  });

  it("rejects bank_transfer booking from unverified guest when Twilio is configured", async () => {
    isTwilioVerifyConfiguredMock.mockReturnValue(true);
    getPropertyByRoomIdMock.mockResolvedValue(propertyWith({ settings: { bank_transfer: { enabled: true } } }));
    findOrCreateGuestMock.mockResolvedValue({ id: "g1", email_verified: false, phone_verified: false });
    await expect(
      submitBooking({ ...BASE_REQUEST, pay_option: "bank_transfer" }),
    ).rejects.toThrow(/phone verification/i);
  });

  it("allows unpaid booking from a phone-verified guest", async () => {
    isTwilioVerifyConfiguredMock.mockReturnValue(true);
    getPropertyByRoomIdMock.mockResolvedValue(propertyWith({ settings: { allow_pay_at_property: true } }));
    findOrCreateGuestMock.mockResolvedValue({ id: "g1", email_verified: false, phone_verified: true });
    const result = await submitBooking({ ...BASE_REQUEST, pay_option: "at_property" });
    expect(result.bookingRef).toBeTruthy();
  });

  it("falls back (no throw) when Twilio is unconfigured — email-verification cascade applies", async () => {
    isTwilioVerifyConfiguredMock.mockReturnValue(false);
    getPropertyByRoomIdMock.mockResolvedValue(propertyWith({ settings: { allow_pay_at_property: true } }));
    findOrCreateGuestMock.mockResolvedValue({ id: "g1", email_verified: false, phone_verified: false });
    const result = await submitBooking({ ...BASE_REQUEST, pay_option: "at_property" });
    expect(result.bookingRef).toBeTruthy();
    // createEmailVerification mock (already in file) is invoked by the cascade.
  });

  it("falls back (no throw) when the client reports an OTP outage", async () => {
    isTwilioVerifyConfiguredMock.mockReturnValue(true);
    getPropertyByRoomIdMock.mockResolvedValue(propertyWith({ settings: { allow_pay_at_property: true } }));
    findOrCreateGuestMock.mockResolvedValue({ id: "g1", email_verified: false, phone_verified: false });
    const result = await submitBooking({ ...BASE_REQUEST, pay_option: "at_property", otp_unavailable: true });
    expect(result.bookingRef).toBeTruthy();
  });

  it("does not gate pay-now bookings regardless of verification", async () => {
    isTwilioVerifyConfiguredMock.mockReturnValue(true);
    getPropertyByRoomIdMock.mockResolvedValue(propertyWith({ stripe_charges_enabled: true }));
    findOrCreateGuestMock.mockResolvedValue({ id: "g1", email_verified: false, phone_verified: false });
    const result = await submitBooking({ ...BASE_REQUEST, pay_option: "now" });
    expect(result.bookingRef).toBeTruthy();
  });
});
```

Adapt `propertyWith` overrides to whatever shape the existing tests use for payment-channel settings (check the existing `#48 payment-channel gate` tests in the same file for exact keys — bank transfer settings are read via `readBankTransfer(property.settings)`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run src/lib/actions/__tests__/booking.test.ts`
Expected: new tests FAIL (gate not implemented; `pay_option` not in signature).

- [ ] **Step 3: Implement**

In `src/lib/actions/booking.ts`:

(a) Add to the `submitBooking` data signature (near `terms_accepted`, ~line 69):
```ts
  // Conditional OTP (spec 2026-06-06): pay option picked in ReviewStep +
  // client-observed Twilio outage. See unpaid-booking gate below.
  pay_option?: "now" | "at_property" | "bank_transfer";
  otp_unavailable?: boolean;
```

(b) Add import:
```ts
import { isTwilioVerifyConfigured } from "@/lib/twilio";
```

(c) After the `findOrCreateGuest` block (after ~line 131), add the gate:
```ts
  // Conditional-OTP gate (spec 2026-06-06): an unpaid booking (pay at
  // property / bank transfer) blocks calendar dates with zero money down, so
  // it requires a verified phone — for ALL plans. Pay-now bookings are
  // exempt: Stripe SCA/3DS already strong-authenticates the payer.
  // Defense in depth: the widget gates the confirm button client-side; this
  // server check stops direct API calls from bypassing it.
  // Fallback: if Twilio is unconfigured or the client saw the send endpoint
  // 503 (outage), we do NOT block the funnel — the booking proceeds and the
  // email-verification cascade below keeps it `pending` until the guest
  // clicks the magic link (pre-2026-06 behaviour, so a forged
  // otp_unavailable flag gains nothing beyond the old status quo).
  const unpaidOption = data.pay_option === "at_property" || data.pay_option === "bank_transfer";
  if (unpaidOption && !guest.phone_verified && isTwilioVerifyConfigured() && !data.otp_unavailable) {
    throw new Error(
      "Phone verification is required to reserve without upfront payment. Please verify your phone number and try again.",
    );
  }
```

(d) Update the stale comment at ~line 396–402: replace the sentence
`Email verification stays as the fallback for properties on the free plan where phone_verification is gated off.`
with
`Email verification stays as the fallback when phone OTP was unavailable (Twilio outage/unconfigured) — see the conditional-OTP gate above.`

- [ ] **Step 4: Run the full booking test file**

Run: `pnpm vitest run src/lib/actions/__tests__/booking.test.ts`
Expected: ALL tests pass (new + pre-existing — the gate must not break existing cases, which send no `pay_option`).

- [ ] **Step 5: Typecheck and commit (include Task 4 files if deferred)**

```bash
pnpm typecheck
git add src/lib/actions/booking.ts src/lib/actions/__tests__/booking.test.ts src/lib/validations.ts src/app/api/bookings/route.ts src/components/booking-widget/store.ts
git commit -m "feat(booking): server-side phone-verification gate for unpaid bookings"
```

---

### Task 6: ReviewStep integration

**Files:**
- Modify: `src/components/booking-widget/steps/ReviewStep.tsx`

- [ ] **Step 1: Wire in the verification state**

Add import:
```tsx
import PhoneVerifyInline from "../PhoneVerifyInline";
```

Add state next to `payOption` (line ~87):
```tsx
  // Conditional OTP: unpaid options require a verified phone. Once verified
  // (or Twilio reported down), the state survives pay-option toggles so the
  // guest is never re-asked in the same session.
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [otpUnavailable, setOtpUnavailable] = useState(false);
  const needsPhoneVerify =
    payOption !== "now" && !demoMode && !phoneVerified && !otpUnavailable;
```

- [ ] **Step 2: Mount the block in the pay-option card**

Inside the pay-option `Card` (after the `payOption === "bank_transfer"` hint paragraph, ~line 559), add:

```tsx
              {payOption !== "now" && phoneVerified && (
                <p className="flex items-center gap-1.5 text-xs text-success-foreground pt-1">
                  <ShieldCheck size={12} className="shrink-0" />
                  {tt("widget.review.verifyPhone.verified")}
                </p>
              )}
              {payOption !== "now" && otpUnavailable && (
                <p className="text-xs text-muted-foreground pt-1">
                  {tt("widget.review.verifyPhone.unavailable")}
                </p>
              )}
              {needsPhoneVerify && (
                <div className="pt-1">
                  <PhoneVerifyInline
                    phone={guestInfo.phone}
                    email={guestInfo.email}
                    locale={locale}
                    onVerified={() => setPhoneVerified(true)}
                    onUnavailable={() => setOtpUnavailable(true)}
                  />
                </div>
              )}
```

(`ShieldCheck` is already imported in ReviewStep.)

- [ ] **Step 3: Gate the confirm button and thread the payload**

Change the pay button `disabled` (line ~718):
```tsx
            disabled={isProcessing || !termsAccepted || needsPhoneVerify}
```

Change the `confirmBooking` call (line ~192):
```tsx
      await confirmBooking(extrasForBooking, locale, {
        payOption,
        otpUnavailable: otpUnavailable || undefined,
      });
```

- [ ] **Step 4: Manual verification (local)**

Run: `pnpm dev`, open `http://localhost:3000/book/<demo-or-seeded-property-id>` for a property with `allow_pay_at_property=true`.
Verify: (a) pay-now → no OTP anywhere, GuestInfoStep still has OTP (removed in Task 7 — double-gate in this intermediate state is expected and harmless: the returning-guest check auto-skips the second prompt); (b) selecting "Pay at property" shows the verify block and disables the button; (c) without Twilio env locally, "Send code" → dev-mode toast → `000000` verifies; (d) toggling back to pay-now hides the block and enables the button.

- [ ] **Step 5: Run widget tests and commit**

```bash
pnpm vitest run src/components/booking-widget
git add src/components/booking-widget/steps/ReviewStep.tsx
git commit -m "feat(widget): require phone OTP in ReviewStep for unpaid pay options"
```

---

### Task 7: Strip OTP from GuestInfoStep

**Files:**
- Modify: `src/components/booking-widget/steps/GuestInfoStep.tsx`
- Modify: `src/lib/i18n/translations.ts` (remove `widget.guestInfo.skipPhoneVerify`, line ~2048)

- [ ] **Step 1: Remove OTP logic**

In `GuestInfoStep.tsx` remove:
- imports `ShieldCheck, Loader2` (from `lucide-react`) and `toast` (from `sonner`) — keep the rest
- `phoneVerificationRequired` from the `useWidgetData()` destructure (line 64)
- const `RESEND_COOLDOWN_SECONDS` (line 60)
- OTP state block (lines 70–76: `otpStage`, `otpCode`, `otpError`, `resendCooldown`)
- the resend-countdown `useEffect` (lines 82–87)
- functions `sendOtp`, `skipOtp`, `checkOtp` (lines 106–164) — keep `handleEmailBlur`
- the entire `{/* OTP code entry */}` conditional block (lines 325–376)
- the `{otpStage !== "code" && ...}` wrapper around the bottom bar — the bar renders unconditionally again

Replace the bottom bar with:

```tsx
      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <Button
          disabled={!isValid}
          onClick={() => {
            analytics.bookingGuestInfoCompleted();
            next();
          }}
          className="w-full rounded-xl py-3.5 h-auto"
        >
          Review Booking
        </Button>
      </div>
```

("Review Booking" was already a hardcoded literal in the pre-existing code — keep parity, don't add a key in this task.)

- [ ] **Step 2: Remove the dead i18n key**

Delete the `"widget.guestInfo.skipPhoneVerify"` line from `src/lib/i18n/translations.ts`.

- [ ] **Step 3: Verify nothing else references the removed pieces**

Run: `grep -rn "skipPhoneVerify\|otpStage" src/`
Expected: no matches.

- [ ] **Step 4: Typecheck + widget tests**

```bash
pnpm typecheck
pnpm vitest run src/components/booking-widget
```
Expected: PASS. If `BookingWidget.test.tsx` asserted on OTP behaviour in GuestInfoStep, update those assertions (the step now goes straight to Review).

- [ ] **Step 5: Commit**

```bash
git add src/components/booking-widget/steps/GuestInfoStep.tsx src/lib/i18n/translations.ts
git commit -m "feat(widget): GuestInfoStep goes straight to Review — OTP moved to ReviewStep"
```

---

### Task 8: Remove the `phone_verification` plan gate

**Files:**
- Modify: `src/lib/plans/config.ts` (lines 29, 58, 82, 112)
- Modify: `src/app/api/property/public/route.ts` (line 89)
- Modify: `src/components/booking-widget/WidgetDataProvider.tsx` (lines 87, 132, 160, 237, 248, 282)

- [ ] **Step 1: plans/config.ts**

Remove `"phone_verification"` from:
- the `Feature` union type (line 29)
- the `pro` array (line 58)
- the `business` array (line 82)
- the `enterprise` array (line 112)

- [ ] **Step 2: property/public route**

Remove line 89 (`phone_verification_required: hasFeature(plan, "phone_verification"),`). Check whether `hasFeature`/`plan` are still used elsewhere in the file (e.g. `id_pre_booking`) before touching their imports — remove the import only if now unused.

- [ ] **Step 3: WidgetDataProvider**

Remove `phoneVerificationRequired` everywhere: context type (line 87), default value (line 132), `useState` (line 160), the field in the `prop` type cast (line 237), the setter call (line 248), and the provider value entry (line 282).

- [ ] **Step 4: Full verification**

```bash
grep -rn "phone_verification\|phoneVerificationRequired" src/
```
Expected: only the historical comment in `booking.ts` if any remains (should have been rewritten in Task 5) — zero functional references.

```bash
pnpm typecheck && pnpm lint && pnpm vitest run
```
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/plans/config.ts src/app/api/property/public/route.ts src/components/booking-widget/WidgetDataProvider.tsx
git commit -m "feat(plans): drop phone_verification gate — OTP is now conditional on pay option, all plans"
```

---

### Task 9: Architecture map + ship

**Files:**
- Modify: `docs/architecture.html` (per CLAUDE.md maintenance rule)

- [ ] **Step 1: Update the architecture map**

Add `PhoneVerifyInline` to the booking-widget component family in the inline JSON node arrays, and update any description of the widget flow that mentions OTP on the guest-info step (now: "OTP on Review, unpaid options only"). Open the file locally to verify the rendered output before committing.

- [ ] **Step 2: Final full-suite run**

```bash
pnpm typecheck && pnpm lint && pnpm vitest run
```
Expected: all PASS.

- [ ] **Step 3: Local smoke test (memory: test locally before pushing)**

`pnpm dev` → full widget flow for both a Stripe-only property (no OTP anywhere) and an `allow_pay_at_property` property (OTP appears only on selecting it; dev-mode `000000` verifies; booking completes).

- [ ] **Step 4: Commit + push to staging**

```bash
git add docs/architecture.html
git commit -m "docs(architecture): PhoneVerifyInline + conditional OTP flow"
git push origin main
```

Staging deploy: verify on https://staging.bedly.io (Twilio IS configured there — real SMS path).

---

## Self-review notes

- **Spec coverage:** behavior matrix → Tasks 5+6; PhoneVerifyInline extraction → Task 3; GuestInfoStep strip → Task 7; server enforcement → Task 5; Twilio fallback → Tasks 1, 3 (503 → onUnavailable), 5 (gate bypass); plan-gate cleanup → Task 8; i18n → Task 2; tests → Tasks 1, 3, 5; billing/marketing mention → verified none exists (grep), so no task needed.
- **Deliberate ordering:** ReviewStep gains the OTP (Task 6) BEFORE GuestInfoStep loses it (Task 7) so no intermediate commit ships with zero verification on unpaid bookings.
- **Known intermediate state:** between Tasks 6 and 7 a Pro+ guest may hit OTP twice in one session; the returning-guest auto-skip makes the second prompt a no-op. Accepted for one commit on staging.
- **`otp_unavailable` trust model:** documented in Task 4/5 — forging it degrades to the pre-change pending+email behaviour, never a confirmed unpaid booking.
