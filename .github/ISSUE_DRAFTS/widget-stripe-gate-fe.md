# Widget: render "Not accepting bookings" overlay + kill phantom confirmation (FE half of #48)

The BE half ([PR TBD]) closes the security hole — `submitBooking` now refuses to write a booking when the property has no payment channel enabled, and `/api/property/public` exposes `stripe_charges_enabled` + `stripe_onboarding_status` so the widget can know before the guest finishes the flow.

Two FE fixes remaining:

## A — Render overlay when the widget can't collect

In `src/components/booking-widget/WidgetDataProvider.tsx`, the property payload now includes:

```ts
stripe_charges_enabled: boolean;
stripe_onboarding_status: "not_started" | "pending" | "requires_action" | "completed" | "restricted";
allow_pay_at_property: boolean;
bank_transfer_enabled: boolean;
```

When **all four** are falsy (`!stripe_charges_enabled && !allow_pay_at_property && !bank_transfer_enabled`), render a full-page "Not accepting bookings yet" state instead of the wizard. Copy:

> **This property isn't accepting bookings yet.**
> The host is still setting things up. Please check back later, or contact them directly.

IT/DE/FR translations to match.

This gate should sit at the top of the widget page (likely `src/app/book/[propertyId]/page.tsx`) so the guest never sees Step 1 at all.

## B — Kill the phantom confirmation ref in `store.ts`

[src/components/booking-widget/store.ts:248](src/components/booking-widget/store.ts#L248):

```ts
const firstRef = results[0]?.bookingRef || generateBookingId();
```

When `/api/bookings` returns an error, `results[0]?.bookingRef` is undefined and the widget **invents** a client-side booking ref (e.g. `CS-FC6368`), then walks the user to the confirmation screen as if it succeeded. This is where the fake confirmations Giuseppe saw in QA come from — the server was refusing the booking (correctly), but the widget masked the error and the guest thought they'd booked.

Fix: drop the fallback. If the server didn't return a ref, show the error state. Something like:

```ts
const firstResult = results[0];
if (!firstResult?.bookingRef) {
  throw new Error(firstResult?.error || "Booking could not be completed.");
}
```

…and surface the error to the `ReviewStep` error state.

## C — ReviewStep silent fall-through

[src/components/booking-widget/steps/ReviewStep.tsx:166-167](src/components/booking-widget/steps/ReviewStep.tsx#L166-L167):

```ts
// Stripe not configured — go to confirmation directly
goTo("confirmation");
```

With the overlay in (A) this path should never fire, but defence in depth: replace with `setError("Payment failed. Please try again.")` so a Stripe misconfiguration doesn't surface as a successful booking.

## Acceptance

- `npx tsc --noEmit` clean (modulo the 2 pre-existing unrelated errors)
- `npx vitest run` green
- Staging: open widget URL for a property with `stripe_charges_enabled=false` and no fallback channels → overlay renders, wizard never starts
- Staging: open widget for a property with bank transfer only → wizard runs, bank-transfer path completes, Stripe path not shown
- Staging: open widget for a Connect-completed property → wizard runs, Stripe checkout redirects normally
- Network-tab check: when `/api/bookings` returns an error, confirmation page is NOT shown — error state surfaces instead

## Why BE had to ship first

The overlay in (A) is trust-on-the-client. A curl or staged widget could bypass it. The BE guard closes that — `submitBooking` refuses at the data layer. FE is pure UX once BE is merged.
