"use client";

import { useState } from "react";
import PhoneVerifyInline from "../PhoneVerifyInline";
import Image from "next/image";
import { useBookingStore, saveReturningGuest } from "../store";
import { useWidgetData, type WidgetExtra } from "../WidgetDataProvider";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { composeStayTerms } from "@/lib/agreements/compose-terms";
import { describePolicy, type CancellationPolicy } from "@/lib/cancellation-policy";
import { AlertTriangle, Lock, ShieldCheck, Zap, Ban, ChevronDown, Clock } from "lucide-react";
import { analytics } from "@/lib/analytics/events";
import { localISODate } from "@/lib/utils/local-date";
import { calculateRoomTotal } from "@/lib/pricing/booking-total";
import { calcCityTax } from "@/lib/pricing/city-tax";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { useWidgetLocale } from "../use-widget-locale";
import { deriveUnitTerm, getUnitForms, unitParams } from "@/lib/i18n/unit-lexicon";
import { formatMoney } from "@/lib/currency";
import type { PropertyType } from "@/lib/supabase/types";

function formatDate(d: Date | null): string {
  if (!d) return "---";
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function calcExtraPrice(extra: WidgetExtra, nights: number): number {
  switch (extra.unit) {
    case "person/night":
      return extra.price * nights;
    case "night":
      return extra.price * nights;
    case "one-way":
    case "flat":
      return extra.price;
  }
}

export default function ReviewStep() {
  const {
    checkIn,
    checkOut,
    nights,
    selectedRoom,
    selectedRooms,
    selectRoom,
    selectedExtras,
    guestInfo,
    goTo,
    confirmBooking,
    adults,
    children: childrenCount,
    childrenUnderAgeCount,
    setChildrenUnderAgeCount,
    lateCheckinFee,
  } = useBookingStore();

  const { extras: EXTRAS, propertyId, demoMode, cancellationPolicy, paymentPolicy, allowPayAtProperty, allowBankTransfer, houseRules, agreementTemplate, rooms: widgetRooms, propertyType, currency, cityTax, vatRate } = useWidgetData();
  const setTermsAccepted = useBookingStore((s) => s.setTermsAccepted);

  // Auto-detects locale via the shared 5-step fallback chain (URL ?lang
  // → localStorage → property default → browser → "en"). SSR-safe.
  const locale: Locale = useWidgetLocale();
  const unitForms = getUnitForms(
    deriveUnitTerm([{
      propertyType: (propertyType as PropertyType | null) ?? null,
      unitKinds: {
        room: widgetRooms.filter((r) => r.unit_kind !== "unit").length,
        unit: widgetRooms.filter((r) => r.unit_kind === "unit").length,
      },
    }]),
    locale
  );
  const up = unitParams(unitForms);
  const tt = (key: Parameters<typeof translate>[0], extra?: Record<string, string | number>) =>
    translate(key, locale, { ...up, ...extra });

  const [termsAccepted, setLocalTermsAccepted] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roomUnavailable, setRoomUnavailable] = useState(false);
  const [payOption, setPayOption] = useState<"now" | "at_property" | "bank_transfer">("now");

  // Conditional OTP: unpaid options require a verified phone. Once verified
  // (or Twilio reported down), the state survives pay-option toggles so the
  // guest is never re-asked in the same session.
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [otpUnavailable, setOtpUnavailable] = useState(false);
  const needsPhoneVerify =
    payOption !== "now" && !demoMode && !phoneVerified && !otpUnavailable;

  // Tiered pricing breakdown — applied per-room so a multi-room booking
  // (rare today) sums correctly. Extra-adult / child fees only apply to
  // the FIRST selected room — splitting party size across rooms is a
  // future feature.
  type Breakdown = ReturnType<typeof calculateRoomTotal>;
  const roomBreakdowns: Array<{ room: typeof selectedRooms[number]; breakdown: Breakdown }> = selectedRooms.map((r, idx) => ({
    room: r,
    breakdown: calculateRoomTotal(
      {
        price: r.pricePerNight,
        base_guests: r.baseGuests,
        extra_adult_fee: r.extraAdultFee,
        child_fee: r.childFee,
        child_free_under_age: r.childFreeUnderAge,
        weekend_price: r.weekendPrice,
        weekend_days: r.weekendDays,
        rate_periods: r.ratePeriods ?? undefined,
      },
      // Apply party size only to the first room. Other rooms charge base only.
      idx === 0
        ? { adults, children: childrenCount, children_under_age_count: childrenUnderAgeCount }
        : { adults: 0, children: 0 },
      nights,
      {
        checkIn: checkIn ? localISODate(checkIn) : undefined,
        checkOut: checkOut ? localISODate(checkOut) : undefined,
      }
    ),
  }));
  const roomTotal = roomBreakdowns.reduce((sum, x) => sum + x.breakdown.total, 0);
  // First-room breakdown for the surcharge sub-counter + line items below.
  const primaryBreakdown = roomBreakdowns[0]?.breakdown;
  const primaryRoom = selectedRooms[0];

  const selectedExtrasData = EXTRAS.filter((e) =>
    selectedExtras.includes(e.id)
  );
  const extrasTotal = selectedExtrasData.reduce(
    (sum, e) => sum + calcExtraPrice(e, nights),
    0
  );

  const cityTaxAmount = cityTax ? calcCityTax(cityTax, { adults, children: childrenCount }, nights) : 0;
  const grandTotal = roomTotal + extrasTotal + lateCheckinFee + (cityTax?.collect === "online" ? cityTaxAmount : 0);

  // Compute deposit/balance split from the property's payment policy.
  // Default to full payment when policy is missing (legacy widget).
  const depositAmount = (() => {
    if (!paymentPolicy || paymentPolicy.type === "full") return grandTotal;
    if (paymentPolicy.type === "deposit_pct") {
      return Math.round((grandTotal * paymentPolicy.deposit_amount) / 100);
    }
    return Math.min(paymentPolicy.deposit_amount, grandTotal);
  })();
  const balanceAmount = grandTotal - depositAmount;
  const hasBalance = balanceAmount > 0;
  const balanceDueDate = hasBalance && checkIn && paymentPolicy
    ? new Date(checkIn.getTime() - paymentPolicy.balance_due_days_before_checkin * 86400000)
    : null;

  const cancellationText = cancellationPolicy?.tiers && cancellationPolicy.tiers.length > 0 && checkIn
    ? describePolicy(cancellationPolicy as CancellationPolicy, localISODate(checkIn)).join(" · ")
    : "";
  const termsText = composeStayTerms({
    locale,
    houseRules,
    cancellationText,
    override: agreementTemplate,
  });

  const handlePay = async () => {
    if (selectedRooms.length === 0 || !checkIn || !checkOut) return;
    setIsProcessing(true);
    setError(null);
    setRoomUnavailable(false);
    analytics.bookingPaymentStarted(selectedRooms.reduce((sum, r) => sum + r.pricePerNight * nights, 0));

    try {
      const ci = localISODate(checkIn);
      const co = localISODate(checkOut);
      const pid = propertyId ? `&propertyId=${propertyId}` : "";
      const res = await fetch(`/api/rooms?checkIn=${ci}&checkOut=${co}${pid}`);
      const available = await res.json();
      if (Array.isArray(available)) {
        const availableIds = new Set(available.map((r: { id: string }) => r.id));
        const allAvailable = selectedRooms.every((r) => availableIds.has(r.id));
        if (!allAvailable) {
          setRoomUnavailable(true);
          setIsProcessing(false);
          return;
        }
      }
    } catch {
      // If check fails (offline), proceed anyway
    }

    try {
      saveReturningGuest(guestInfo);
      const extrasForBooking = selectedExtrasData.map((e) => ({
        id: e.id,
        name: e.name,
        price: calcExtraPrice(e, nights),
      }));

      await confirmBooking(extrasForBooking, locale, {
        payOption,
        otpUnavailable: otpUnavailable || undefined,
        // #316 — hand the same grand total the guest sees here to the store so
        // the confirmation screen shows it verbatim (not a price×nights recompute).
        grandTotal,
      });

      // Get the bookingRef that was just created
      const currentBookingId = useBookingStore.getState().bookingId;

      // Pay-at-property path: skip Stripe entirely, go straight to confirmation.
      // The booking is already created in submitBooking() with paid=0.
      if (payOption === "at_property") {
        await fetch("/api/bookings/pending-method", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ref: currentBookingId, method: "on_arrival" }),
        }).catch(() => {});
        goTo("confirmation");
        return;
      }

      // Bank transfer: mark the booking as pending and redirect to the
      // instructions page where the guest sees IBAN + reference code.
      if (payOption === "bank_transfer") {
        await fetch("/api/bookings/pending-method", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ref: currentBookingId, method: "bank_transfer" }),
        }).catch(() => {});
        window.location.href = `/booking/bank-transfer/${currentBookingId}?email=${encodeURIComponent(guestInfo.email)}`;
        return;
      }

      const stripeRes = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomName: selectedRoom?.name,
          roomPrice: selectedRoom?.pricePerNight,
          nights,
          extras: extrasForBooking,
          guestEmail: guestInfo.email,
          guestName: guestInfo.name,
          bookingRef: currentBookingId || "pending",
          checkIn: checkIn ? localISODate(checkIn) : undefined,
          checkOut: checkOut ? localISODate(checkOut) : undefined,
        }),
      });

      const stripeData = await stripeRes.json();

      if (stripeData.url) {
        window.location.href = stripeData.url;
        return;
      }

      // Stripe returned 200 without a checkout URL — previously this silently
      // walked the guest to the confirmation screen, producing phantom bookings
      // when Stripe wasn't configured (see QA P0-6). Now we surface it instead.
      setError(stripeData.error || "We couldn't start the payment. Please try again or contact the host.");
    } catch (err) {
      // Surface the actual error so guests (and host support) can act on it —
      // generic "Payment failed" was hiding rate-limit, duplicate-detection,
      // and validation failures during live E2E tests.
      const msg = err instanceof Error ? err.message : "Payment failed. Please try again.";
      setError(msg);
      console.error("[ReviewStep] payment error:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <h2 className="text-xl font-bold text-foreground mb-4">
          {tt("widget.review.title")}
        </h2>

        {/* Unified booking summary card */}
        <Card className="mb-4">
          <CardContent className="p-0">
            {/* Room with thumbnail */}
            <button
              className="w-full p-4 text-left cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => goTo("rooms")}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  {selectedRooms.length > 1 ? tt("widget.review.roomsCount", { n: selectedRooms.length }) : tt("widget.review.room")}
                </span>
                <span className="text-sm text-primary">{tt("widget.common.edit")}</span>
              </div>
              {selectedRooms.map((room) => (
                <div key={room.id} className="flex items-center gap-3">
                  {room.image ? (
                    <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0 relative">
                      <Image
                        src={room.image}
                        alt={room.name}
                        fill
                        className="object-cover"
                        sizes="56px"
                      />
                    </div>
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-muted shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-base font-semibold text-foreground">
                      {room.name}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {room.type === "Entire place" ? tt("widget.review.entirePlace") : room.type} &middot; {tt("widget.review.maxGuests").replace("{n}", String(room.maxGuests))}
                    </div>
                  </div>
                </div>
              ))}
            </button>

            <Separator />

            {/* Dates */}
            <button
              className="w-full px-4 py-3 text-left cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => goTo("dates")}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm text-foreground">
                    {formatDate(checkIn)} &rarr; {formatDate(checkOut)}
                  </span>
                  <span className="text-sm text-muted-foreground ml-2">
                    &middot; {(nights === 1 ? tt("widget.review.nightCount") : tt("widget.review.nightsCount")).replace("{n}", String(nights))}
                  </span>
                </div>
                <span className="text-sm text-primary">{tt("widget.common.edit")}</span>
              </div>
            </button>

            <Separator />

            {/* Guest */}
            <button
              className="w-full px-4 py-3 text-left cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => goTo("guest-info")}
            >
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <span className="text-sm text-foreground">{guestInfo.name}</span>
                  <span className="text-sm text-muted-foreground ml-2">&middot; {guestInfo.email}</span>
                </div>
                <span className="text-sm text-primary shrink-0 ml-2">{tt("widget.common.edit")}</span>
              </div>
            </button>
          </CardContent>
        </Card>

        {/* Price breakdown */}
        <Card className="mb-4">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {tt("widget.review.priceBreakdown")}
              </span>
              <Button variant="ghost" size="sm" onClick={() => goTo("extras")}>
                {tt("widget.review.editExtras")}
              </Button>
            </div>

            {/* Room lines + per-room tiered surcharge breakdown */}
            {roomBreakdowns.map(({ room, breakdown }) => (
              <div key={room.id} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-foreground">
                    {room.name} &times; {nights} night{nights !== 1 ? "s" : ""}
                  </span>
                  <span className="text-foreground font-medium">
                    {formatMoney(breakdown.base, currency)}
                  </span>
                </div>
                {breakdown.weekend_nights > 0 && (
                  <div className="space-y-1 pl-3">
                    {breakdown.weekday_nights > 0 && (
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{breakdown.weekday_nights} {breakdown.weekday_nights === 1 ? tt("widget.review.weekdayNight") : tt("widget.review.weekdayNights")}</span>
                        <span>{formatMoney(breakdown.weekday_total, currency)}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{breakdown.weekend_nights} {breakdown.weekend_nights === 1 ? tt("widget.review.weekendNight") : tt("widget.review.weekendNights")}</span>
                      <span>{formatMoney(breakdown.weekend_total, currency)}</span>
                    </div>
                  </div>
                )}
                {breakdown.extra_adults > 0 && breakdown.extra_adults_total > 0 && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground pl-3">
                    <span>
                      + {breakdown.extra_adults} extra adult{breakdown.extra_adults > 1 ? "s" : ""}
                    </span>
                    <span>{formatMoney(breakdown.extra_adults_total, currency)}</span>
                  </div>
                )}
                {breakdown.paying_children > 0 && breakdown.paying_children_total > 0 && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground pl-3">
                    <span>
                      + {breakdown.paying_children} child{breakdown.paying_children > 1 ? "ren" : ""}
                    </span>
                    <span>{formatMoney(breakdown.paying_children_total, currency)}</span>
                  </div>
                )}
                {breakdown.free_children > 0 && (
                  <div className="flex items-center justify-between text-xs text-success-foreground pl-3">
                    <span>
                      − {breakdown.free_children} child{breakdown.free_children > 1 ? "ren" : ""} free
                      {room.childFreeUnderAge ? ` under ${room.childFreeUnderAge}y` : ""}
                    </span>
                    <span>{formatMoney(0, currency)}</span>
                  </div>
                )}
              </div>
            ))}

            {/* Free-under-age sub-counter — appears only when the primary
                room has a threshold AND there are children booked. Lets
                the guest declare how many qualify for the free rate. */}
            {primaryRoom?.childFreeUnderAge &&
              primaryRoom.childFreeUnderAge > 0 &&
              childrenCount > 0 && (
                <div className="rounded-lg border border-border bg-muted/30 p-3 mt-2">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-medium text-foreground">
                        {tt("widget.review.ofWhichUnderAge").replace("{age}", String(primaryRoom.childFreeUnderAge))}
                      </div>
                      <div className="text-muted-foreground mt-0.5">
                        {tt("widget.review.ofWhichUnderAgeHint")}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        disabled={childrenUnderAgeCount <= 0}
                        onClick={() => setChildrenUnderAgeCount(childrenUnderAgeCount - 1)}
                        aria-label={tt("widget.review.aria.decrease")}
                      >
                        −
                      </Button>
                      <span className="min-w-[20px] text-center font-semibold tabular-nums">
                        {childrenUnderAgeCount}
                      </span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        disabled={childrenUnderAgeCount >= childrenCount}
                        onClick={() => setChildrenUnderAgeCount(childrenUnderAgeCount + 1)}
                        aria-label={tt("widget.review.aria.increase")}
                      >
                        +
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            {/* Mark primary breakdown as referenced for TS narrowing */}
            {void primaryBreakdown}

            {/* Extra lines */}
            {selectedExtrasData.map((e) => (
              <div key={e.id} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {e.icon || "✨"} {e.name}
                </span>
                <span className="text-foreground font-medium">
                  {formatMoney(calcExtraPrice(e, nights), currency)}
                </span>
              </div>
            ))}

            {selectedExtrasData.length === 0 && lateCheckinFee === 0 && (
              <div className="text-sm text-muted-foreground">{tt("widget.review.noExtras")}</div>
            )}

            {/* Late check-in fee line item */}
            {lateCheckinFee > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Clock size={13} className="shrink-0" />
                  {tt("review.lateCheckinFee")}
                </span>
                <span className="text-foreground font-medium">
                  {formatMoney(lateCheckinFee, currency)}
                </span>
              </div>
            )}

            {/* City tax — online collection: breakdown row */}
            {cityTax?.collect === "online" && cityTaxAmount > 0 && (() => {
              const detail = `${formatMoney(cityTax.adult_rate, currency)} × ${adults} × ${nights}` +
                (cityTax.child_rate > 0 && childrenCount > 0
                  ? ` + ${formatMoney(cityTax.child_rate, currency)} × ${childrenCount} × ${nights}`
                  : "");
              return (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {tt("widget.review.cityTax").replace("{detail}", detail)}
                  </span>
                  <span className="text-foreground font-medium">{formatMoney(cityTaxAmount, currency)}</span>
                </div>
              );
            })()}

            <div className="mt-3 mb-2">
              <Separator />
            </div>

            {/* Total */}
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-foreground">{tt("widget.review.total")}</span>
              <span className="text-xl font-bold text-foreground">
                {formatMoney(grandTotal, currency)}
              </span>
            </div>

            {/* Informational VAT line — prices are VAT-inclusive; shown only
                when the host configured a rate (exempt hosts leave it unset).
                The tourist tax is not VATable, so it is excluded from the base. */}
            {typeof vatRate === "number" && vatRate > 0 && (() => {
              const vatBase = grandTotal - (cityTax?.collect === "online" ? cityTaxAmount : 0);
              const vatIncluded = Math.round((vatBase - vatBase / (1 + vatRate / 100)) * 100) / 100;
              return (
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-muted-foreground">
                    {tt("widget.review.vatIncluded").replace("{rate}", String(vatRate))}
                  </span>
                  <span className="text-xs text-muted-foreground">{formatMoney(vatIncluded, currency, { decimals: 2 })}</span>
                </div>
              );
            })()}
          </CardContent>
        </Card>

        {/* City tax — onsite collection: amber notice below the total card */}
        {cityTax?.collect === "onsite" && cityTaxAmount > 0 && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 mb-4">
            {tt("widget.review.cityTaxOnsite").replace("{amount}", formatMoney(cityTaxAmount, currency))}
          </div>
        )}

        {/* Pay option toggle — shown when the host allows pay-at-property or bank transfer */}
        {(allowPayAtProperty || allowBankTransfer) && (
          <Card className="mb-4">
            <CardContent className="p-4 space-y-2">
              <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {tt("widget.review.howToPay")}
              </span>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setPayOption("now")}
                  className={`rounded-lg border px-3 py-2.5 text-left transition ${
                    payOption === "now"
                      ? "border-primary bg-primary/5 text-foreground"
                      : "border-border text-muted-foreground hover:border-foreground/30"
                  }`}
                >
                  <div className="text-sm font-medium">{tt("widget.review.payOnline")}</div>
                  <div className="text-xs text-muted-foreground">{tt(currency === "CHF" ? "widget.review.payOnlineMethodsChf" : "widget.review.payOnlineMethodsEur")}</div>
                </button>
                {allowBankTransfer && (
                  <button
                    type="button"
                    onClick={() => setPayOption("bank_transfer")}
                    className={`rounded-lg border px-3 py-2.5 text-left transition ${
                      payOption === "bank_transfer"
                        ? "border-primary bg-primary/5 text-foreground"
                        : "border-border text-muted-foreground hover:border-foreground/30"
                    }`}
                  >
                    <div className="text-sm font-medium">{tt("widget.review.bankTransfer")}</div>
                    <div className="text-xs text-muted-foreground">We&apos;ll show you the IBAN after you reserve</div>
                  </button>
                )}
                {allowPayAtProperty && (
                  <button
                    type="button"
                    onClick={() => setPayOption("at_property")}
                    className={`rounded-lg border px-3 py-2.5 text-left transition ${
                      payOption === "at_property"
                        ? "border-primary bg-primary/5 text-foreground"
                        : "border-border text-muted-foreground hover:border-foreground/30"
                    }`}
                  >
                    <div className="text-sm font-medium">{tt("widget.review.payAtProperty")}</div>
                    <div className="text-xs text-muted-foreground">{tt("widget.review.payAtPropertyHint")}</div>
                  </button>
                )}
              </div>
              {payOption === "at_property" && (
                <p className="text-xs text-muted-foreground pt-1">
                  {tt("widget.review.payAtPropertyDesc")}
                </p>
              )}
              {payOption === "bank_transfer" && (
                <p className="text-xs text-muted-foreground pt-1">
                  After you reserve we&apos;ll show the IBAN and a reference code. Your booking is held until the transfer arrives.
                </p>
              )}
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
                    name={guestInfo.name}
                    locale={locale}
                    onVerified={() => setPhoneVerified(true)}
                    onUnavailable={() => setOtpUnavailable(true)}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Payment plan (deposit + balance) — hidden when paying at property */}
        {hasBalance && balanceDueDate && payOption === "now" && (
          <Card className="mb-4 border-primary/20 bg-primary/5">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-semibold uppercase tracking-wider text-foreground">
                  {tt("widget.review.paymentPlan")}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground">{tt("widget.review.payNowDeposit")}</span>
                <span className="font-medium text-foreground">{formatMoney(depositAmount, currency)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  Balance due {balanceDueDate.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                </span>
                <span className="font-medium text-foreground">{formatMoney(balanceAmount, currency)}</span>
              </div>
              <p className="text-xs text-muted-foreground pt-1">
                We&apos;ll automatically charge the balance with the same card. You&apos;ll get a reminder 3 days before.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Cancellation policy with tier breakdown */}
        {cancellationPolicy && cancellationPolicy.tiers && cancellationPolicy.tiers.length > 0 && checkIn && (
          <details className="group rounded-xl bg-muted/50 px-4 py-3 mb-4">
            <summary className="flex items-center justify-between cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{cancellationPolicy.label}</span>
              </p>
              <ChevronDown size={14} className="text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <ul className="mt-3 space-y-1.5 text-xs text-muted-foreground">
              {[...cancellationPolicy.tiers]
                .sort((a, b) => b.days_before_checkin - a.days_before_checkin)
                .map((tier, i) => {
                  const cutoff = new Date(checkIn.getTime() - tier.days_before_checkin * 86400000);
                  const dateStr = cutoff.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
                  const label =
                    tier.refund_percent === 100
                      ? `Full refund until ${dateStr}`
                      : tier.refund_percent === 0
                        ? `No refund after ${dateStr}`
                        : `${tier.refund_percent}% refund until ${dateStr}`;
                  return (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-foreground/60">•</span>
                      <span>{label}</span>
                    </li>
                  );
                })}
            </ul>
            {cancellationPolicy.custom_text && (
              <p className="mt-3 text-xs text-muted-foreground italic border-t border-border pt-2">
                {cancellationPolicy.custom_text}
              </p>
            )}
          </details>
        )}

        {/* Error states */}
        {roomUnavailable && (
          <Card className="border-destructive/30 bg-destructive/5 mb-4">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start gap-3">
                <AlertTriangle size={20} className="text-destructive shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-foreground text-base">
                    {tt("widget.review.roomUnavailable")}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {tt("widget.review.roomUnavailableDesc")}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  selectRoom(null);
                  goTo("rooms");
                }}
              >
                {tt("widget.review.chooseAnother")}
              </Button>
            </CardContent>
          </Card>
        )}

        {error && (
          <div className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive mb-4">
            {error}
          </div>
        )}
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card space-y-3">
        {demoMode ? (
          <div className="space-y-3">
            <Button
              disabled
              className="w-full rounded-xl py-3.5 h-auto text-base font-semibold opacity-50"
            >
              {tt("widget.review.payButton").replace("{amount}", formatMoney(grandTotal, currency, { decimals: 2 }))}
            </Button>
            <Button
              variant="outline"
              className="w-full rounded-xl py-3.5 h-auto text-base font-semibold"
              asChild
            >
              <a href="/signup">{tt("widget.review.signupToAccept")}</a>
            </Button>
          </div>
        ) : (
          <>
        <div className="space-y-1.5">
          <div className="flex items-start gap-2 text-sm text-foreground">
            <Checkbox
              id="accept-terms"
              checked={termsAccepted}
              onCheckedChange={(v) => {
                const next = v === true;
                setLocalTermsAccepted(next);
                setTermsAccepted(next);
              }}
              className="mt-0.5"
            />
            <label htmlFor="accept-terms" className="cursor-pointer">
              {translate("widget.review.termsAcceptLabel", locale)}{" "}
              <button
                type="button"
                onClick={(e) => {
                  // Inline link inside the label — preventDefault stops the
                  // label from toggling the checkbox when "Leggi" is tapped.
                  e.preventDefault();
                  setTermsOpen((o) => !o);
                }}
                className="font-semibold text-primary underline underline-offset-2"
              >
                {translate(termsOpen ? "widget.review.termsHide" : "widget.review.termsRead", locale)}
              </button>
            </label>
          </div>
          {termsOpen && (
            <pre className="whitespace-pre-wrap rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground max-h-48 overflow-auto font-sans">
              {termsText}
            </pre>
          )}
        </div>
          <Button
            disabled={isProcessing || !termsAccepted || needsPhoneVerify}
            onClick={handlePay}
            className="w-full rounded-xl py-3.5 h-auto text-base font-semibold"
          >
            {isProcessing
              ? tt("widget.review.processing")
              : payOption === "at_property"
                ? tt("widget.review.reservePayArrival")
                : payOption === "bank_transfer"
                  ? tt("widget.review.reserveGetIban")
                  : hasBalance
                    ? tt("widget.review.payDeposit").replace("{amount}", formatMoney(depositAmount, currency, { decimals: 2 }))
                    : tt("widget.review.payButton").replace("{amount}", formatMoney(grandTotal, currency, { decimals: 2 }))}
          </Button>
          </>
        )}

        {/* Stripe branding */}
        <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Lock size={11} />
          <span>{tt("widget.review.secureCheckout")}</span>
          <svg viewBox="0 0 60 25" className="h-[14px] inline-block" aria-label="Stripe">
            <path
              fill="currentColor"
              d="M59.64 14.28h-8.06c.19 1.93 1.6 2.55 3.2 2.55 1.64 0 2.96-.37 4.05-.95v3.32a12.3 12.3 0 0 1-4.56.85c-4.14 0-6.6-2.55-6.6-6.8 0-3.65 2.16-6.87 6.1-6.87 3.72 0 5.98 2.74 5.98 6.5 0 .42-.05 1.01-.11 1.4zm-4.14-5.62c0-.05-3.54-.05-3.54 0-.02 0-.03.03-.03.03 0 1.35.67 2.82 1.82 2.82 1.2 0 1.78-1.47 1.78-2.82 0 0-.01-.03-.03-.03zM41.14 20h3.93V7.5h-3.93V20zm0-14.65h3.93V1.5h-3.93v3.85zM35.42 7.97c-.61-.32-1.44-.53-2.24-.53-2.68 0-4.28 1.93-4.28 4.53 0 2.37 1.4 4.27 4.02 4.27.91 0 1.76-.21 2.5-.62V19c-.84.41-1.94.63-3.19.63-4.94 0-7.4-3.32-7.4-7.6 0-4.18 2.93-7.67 7.63-7.67 1.13 0 2.22.22 2.96.57v3.04zM22.4 7.5h-2.72v-3.4l-3.93.82V7.5H13.5v3.17h2.25v4.67c0 3.02 1.27 4.67 4.33 4.67 1.07 0 2.08-.22 2.82-.65v-3.08c-.49.22-1.12.36-1.67.36-1.04 0-1.55-.63-1.55-1.69V10.67h2.72V7.5zM10.87 13.08c0-1.84-.75-3.12-2.38-3.12-.98 0-1.85.57-2.33 1.35V7.5H2.23V20h3.93v-6.87c.28-.66.88-1.13 1.56-1.13.85 0 1.18.6 1.18 1.53V20h3.97v-6.92z"
            />
          </svg>
        </div>

        {/* Trust signals */}
        <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Ban size={12} />
            {tt("widget.review.noHiddenFees")}
          </span>
          <span className="flex items-center gap-1">
            <Zap size={12} />
            {tt("widget.review.instantConfirmation")}
          </span>
          <span className="flex items-center gap-1">
            <ShieldCheck size={12} />
            {tt("widget.review.securePayment")}
          </span>
        </div>
      </div>
    </div>
  );
}
