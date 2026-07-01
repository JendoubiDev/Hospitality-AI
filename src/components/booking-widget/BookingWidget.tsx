"use client";

import { useEffect } from "react";
import { useBookingStore } from "./store";
import { WidgetDataProvider, useWidgetData } from "./WidgetDataProvider";
import ProgressBar from "./components/ProgressBar";
import OfflineBanner from "./components/OfflineBanner";
import NotAcceptingOverlay from "./components/NotAcceptingOverlay";
import DateStep from "./steps/DateStep";
import RoomStep from "./steps/RoomStep";
import ExtrasStep from "./steps/ExtrasStep";
import ArrivalTimeStep from "./steps/ArrivalTimeStep";
import GuestInfoStep from "./steps/GuestInfoStep";
import ReviewStep from "./steps/ReviewStep";
import ConfirmationStep from "./steps/ConfirmationStep";
import { analytics } from "@/lib/analytics/events";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { useWidgetLocale, resolveWidgetLocale } from "./use-widget-locale";
import { deriveUnitTerm, getUnitForms, unitParams } from "@/lib/i18n/unit-lexicon";
import type { PropertyType } from "@/lib/supabase/types";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { AlertCircle, ChevronLeft, X } from "lucide-react";

// Maps the current widget step to its localized dialog-title key. The
// title is rendered inside an `sr-only` SheetTitle so Radix's DialogContent
// has an accessible name (Radix throws a console warning without one),
// while each step renders its own visible heading in the body — closes
// audit G2-005 (two competing headings) and G2-001 (missing description).
const DIALOG_TITLE_KEY = {
  dates: "widget.dialog.dates",
  rooms: "widget.dialog.rooms",
  extras: "widget.dialog.extras",
  "arrival-time": "widget.dialog.arrivalTime",
  "guest-info": "widget.dialog.guestInfo",
  "guest-list": "widget.dialog.guestList",
  review: "widget.dialog.review",
  confirmation: "widget.dialog.confirmation",
} as const satisfies Record<string, Parameters<typeof translate>[0]>;

export type BookingGateState = "loading" | "ready" | "unavailable" | "not_accepting";

export function resolveBookingGateState({
  loading,
  demoMode,
  propertyLoadFailed,
  hasAnyPaymentChannel,
}: {
  loading: boolean;
  demoMode: boolean;
  propertyLoadFailed: boolean;
  hasAnyPaymentChannel: boolean;
}): BookingGateState {
  if (loading) return "loading";
  if (demoMode) return "ready";
  if (propertyLoadFailed) return "unavailable";
  if (hasAnyPaymentChannel) return "ready";
  return "not_accepting";
}

function BookingLinkUnavailable() {
  // This branch renders when the property failed to load, so the
  // WidgetDataProvider has propertyLocale=null. useWidgetLocale still
  // resolves URL → localStorage → browser → "en" correctly — the
  // property-default step is just skipped.
  const locale: Locale = useWidgetLocale();
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 text-center gap-4">
      <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
        <AlertCircle className="h-7 w-7 text-muted-foreground" aria-hidden />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-bold text-foreground">{tt("widget.linkUnavailable.title")}</h2>
        <p className="text-sm text-muted-foreground max-w-sm">
          {tt("widget.linkUnavailable.description")}
        </p>
      </div>
    </div>
  );
}

function StepContent() {
  const step = useBookingStore((s) => s.step);
  const direction = useBookingStore((s) => s.direction);
  const setHasExtras = useBookingStore((s) => s.setHasExtras);
  const setHasLateCheckinTiers = useBookingStore((s) => s.setHasLateCheckinTiers);
  const { loading, hasAnyPaymentChannel, propertyLoadFailed, demoMode, propertyName, extras, lateCheckinTiers } = useWidgetData();

  // Sync extras availability into the store as soon as data loads (before the
  // guest navigates past rooms), so next()/back() skip the empty extras step
  // and the progress bar shows the correct total. Fixes the empty "Extra" step
  // reported when a property has no active extras.
  useEffect(() => {
    if (!loading) setHasExtras(extras.length > 0);
  }, [loading, extras.length, setHasExtras]);

  // Same for late check-in tiers: sync from the provider on load so the
  // arrival-time step is REACHABLE for properties that configured tiers.
  // Previously hasLateCheckinTiers defaulted false and was only set from
  // inside ArrivalTimeStep — which never mounted because next() skipped it
  // while the flag was still false (issue #383). ArrivalTimeStep keeps its
  // own auto-advance as a safety net for the no-tiers case.
  useEffect(() => {
    if (!loading) setHasLateCheckinTiers((lateCheckinTiers?.length ?? 0) > 0);
  }, [loading, lateCheckinTiers, setHasLateCheckinTiers]);

  const animation =
    direction === "forward"
      ? "animate-[slide-up_0.25s_ease-out]"
      : "animate-[slide-down_0.25s_ease-out]";

  const gateState = resolveBookingGateState({
    loading,
    demoMode,
    propertyLoadFailed,
    hasAnyPaymentChannel,
  });

  if (gateState === "unavailable") {
    return (
      <div className="flex-1 flex flex-col min-h-0">
        <BookingLinkUnavailable />
      </div>
    );
  }

  if (gateState === "not_accepting") {
    return (
      <div className="flex-1 flex flex-col min-h-0">
        <NotAcceptingOverlay propertyName={propertyName} />
      </div>
    );
  }

  return (
    <div key={step} className={`flex-1 flex flex-col min-h-0 ${animation}`}>
      {step === "dates" && <DateStep />}
      {step === "rooms" && <RoomStep />}
      {step === "extras" && <ExtrasStep />}
      {step === "arrival-time" && <ArrivalTimeStep />}
      {step === "guest-info" && <GuestInfoStep />}
      {/* guest-list moved to /stay/[bookingId] portal — see epic #216 */}
      {step === "review" && <ReviewStep />}
      {step === "confirmation" && <ConfirmationStep />}
    </div>
  );
}

/** Renders the sr-only SheetTitle using unit-aware params from WidgetDataProvider.
 *  Must be a child of WidgetDataProvider to read rooms + propertyType. */
function DialogTitleContent({ step, locale }: { step: keyof typeof DIALOG_TITLE_KEY; locale: Locale }) {
  const { rooms, propertyType } = useWidgetData();
  const forms = getUnitForms(
    deriveUnitTerm([{
      propertyType: (propertyType as PropertyType | null) ?? null,
      unitKinds: {
        room: rooms.filter((r) => r.unit_kind !== "unit").length,
        unit: rooms.filter((r) => r.unit_kind === "unit").length,
      },
    }]),
    locale
  );
  const up = unitParams(forms);
  return <>{translate(DIALOG_TITLE_KEY[step], locale, up)}</>;
}

export default function BookingWidget({ propertyId, demoMode = false }: { propertyId?: string; demoMode?: boolean }) {
  const { isOpen, close, step, back } = useBookingStore();
  // This component is the PARENT of WidgetDataProvider in the tree —
  // calling useWidgetLocale() here would read the default (empty)
  // context, skipping the host-default step. So derive locale purely
  // from URL + localStorage + browser + "en" using the pure helper.
  // Step components rendered as the provider's children below DO use
  // useWidgetLocale() and get the full 5-step chain.
  const locale: Locale = resolveWidgetLocale({
    urlLang: typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("lang") : null,
    savedLang: typeof window !== "undefined" ? window.localStorage.getItem("locale") : null,
    browserLang: typeof navigator !== "undefined" ? navigator.language : null,
  });
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

  const canGoBack = step !== "dates" && step !== "confirmation";

  return (
    <WidgetDataProvider propertyId={propertyId} demoMode={demoMode}>
    <Sheet open={isOpen} onOpenChange={(open) => { if (open) analytics.bookingWidgetOpened(propertyId || ""); if (!open) close(); }}>
      <SheetContent
        side="bottom"
        className="inset-0 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[420px] sm:h-[680px] sm:rounded-2xl h-full w-full flex flex-col overflow-hidden p-0 border-0 [&>button:last-of-type]:hidden"
      >
        {/* Header */}
        <SheetHeader className="flex flex-row items-center justify-between px-4 py-3 border-b border-border bg-card shrink-0 space-y-0">
          {canGoBack ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={back}
              aria-label={tt("widget.common.goBack")}
              className="rounded-full"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          ) : (
            <div className="w-9" />
          )}

          {/* Radix DialogContent requires an accessible name + description.
              Both are present here for screen readers but visually hidden
              (`sr-only`) so they don't compete with each step's body
              heading — pre-fix the dialog showed BOTH a chrome title
              ("Select dates") AND a body heading ("Seleziona le date"),
              often in different languages (audit G1-001 + G2-005). The
              SheetDescription closes Radix's "Missing 'Description'"
              console warning (audit G2-001). */}
          <SheetTitle className="sr-only">
            <DialogTitleContent step={(step as keyof typeof DIALOG_TITLE_KEY) ?? "dates"} locale={locale} />
          </SheetTitle>
          <SheetDescription className="sr-only">
            {tt("widget.dialog.description")}
          </SheetDescription>

          {!demoMode ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={close}
              aria-label={tt("widget.common.close")}
              className="rounded-full"
            >
              <X className="h-4 w-4" />
            </Button>
          ) : (
            <div className="w-9" />
          )}
        </SheetHeader>

        {/* Offline banner */}
        <OfflineBanner />

        {/* Progress bar */}
        <ProgressBar />

        {/* Step content */}
        <StepContent />
      </SheetContent>
    </Sheet>
    </WidgetDataProvider>
  );
}
