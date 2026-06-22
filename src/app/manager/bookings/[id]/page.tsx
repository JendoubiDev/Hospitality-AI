"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { checkInGuest, checkOutGuest, cancelBooking } from "@/lib/actions/manager";
import { archiveBooking, unarchiveBooking } from "@/lib/actions/booking";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AgreementCard } from "@/components/manager/AgreementCard";
import { PaymentSchedule } from "@/components/manager/PaymentSchedule";
import { BankTransferPending } from "@/components/manager/BankTransferPending";
import { BookingGuestsSection } from "@/components/manager/BookingGuestsSection";
import { BookerCheckinShare } from "@/components/manager/BookerCheckinShare";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import { ExternalLink, Trash2, Archive, ArchiveRestore } from "lucide-react";
import { calculateRoomTotal as calculateRoomTotalLocal } from "@/lib/pricing/booking-total";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";
import { useScope } from "@/lib/scope/context";
import { formatMoney } from "@/lib/currency";
import { SendReceiptButton } from "@/components/manager/SendReceiptButton";
import { BookingBackLink } from "@/components/manager/BookingBackLink";
import { BookingStickyHeader } from "@/components/manager/BookingStickyHeader";
import { BookingIdentityCard } from "@/components/manager/BookingIdentityCard";
import { BookingPaymentCard } from "@/components/manager/BookingPaymentCard";
import { BookingDatesCard } from "@/components/manager/BookingDatesCard";
import { BookingSection } from "@/components/manager/BookingSection";
import { StripeReconcileAlert } from "@/components/manager/StripeReconcileAlert";
import { CheckinStatusBadge, type CheckinAggregateStatus } from "@/components/manager/CheckinStatusBadge";
import { generateGuideToken } from "@/lib/guide-token";

type BookingDetail = {
  id: string;
  booking_ref: string;
  check_in: string;
  check_out: string;
  status: "pending" | "confirmed" | "checked-in" | "checked-out" | "cancelled";
  total: number;
  paid: number;
  extras: Array<{ id: string; name: string; price: number }>;
  channel: string;
  adults?: number;
  children?: number;
  children_under_age_count?: number;
  archived_at?: string | null;
  city_tax_amount?: number | null;
  city_tax_collect?: "online" | "onsite" | null;
  precheckin_completed_at?: string | null;
  stripe_checkout_session_id?: string | null;
  stripe_payment_intent_id?: string | null;
  pending_payment_method?: string | null;
  rooms: {
    name: string;
    emoji: string;
    type: string;
    price: number;
    size_sqm: number;
    photos: string[];
    property_id?: string | null;
    base_guests?: number | null;
    extra_adult_fee?: number | null;
    child_fee?: number | null;
    child_free_under_age?: number | null;
  } | null;
  guests: { name: string; email: string; phone: string; email_verified?: boolean; phone_verified?: boolean; id_verified?: boolean; visits_count?: number } | null;
};

export default function BookingDetailPage() {
  const { t, locale } = useI18n();
  const { tu } = useUnitLexicon();
  const { currencyFor } = useScope();
  const params = useParams();
  const router = useRouter();
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [checkinDialogOpen, setCheckinDialogOpen] = useState(false);
  const [checkoutDialogOpen, setCheckoutDialogOpen] = useState(false);
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [checkinSectionStatus, setCheckinSectionStatus] = useState<{
    status: CheckinAggregateStatus;
    complete: number;
    total: number;
  }>({ status: "pending", complete: 0, total: 0 });

  useEffect(() => {
    fetch(`/api/bookings-list/${params.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: BookingDetail | null) => {
        setBooking(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.id]);

  const handleCheckinStatusChange = useCallback(
    (status: CheckinAggregateStatus, complete: number, total: number) =>
      setCheckinSectionStatus({ status, complete, total }),
    [],
  );

  const handleReconcileStripe = async () => {
    if (!booking) return;
    setReconciling(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.booking_ref)}/reconcile-stripe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Reconcile failed");
      if (data.reconciled) {
        toast.success(t("bookingDetail.toastConfirmedStripe"));
      } else if (data.alreadyConfirmed) {
        toast.success(t("bookingDetail.toastAlreadyConfirmed"));
      } else {
        toast.info(data.message || "Payment not yet completed");
      }
      // Refetch
      const fresh = await fetch(`/api/bookings-list/${params.id}`).then((r) => (r.ok ? r.json() : null));
      if (fresh) setBooking(fresh);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reconcile failed");
    } finally {
      setReconciling(false);
    }
  };

  const handleAction = async (action: (id: string) => Promise<void>, successMsg: string) => {
    if (!booking) return;
    setActing(true);
    try {
      await action(booking.id);
      toast.success(successMsg);
      router.push("/manager/bookings");
    } catch (err) {
      console.error("[handleAction]", err);
      toast.error(t("bookingDetail.toastActionFailed"));
    } finally {
      setActing(false);
    }
  };

  if (loading) return (
    <div className="p-2 lg:p-0 max-w-2xl space-y-6">
      <Skeleton className="h-4 w-40" />
      <Card>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="flex items-center gap-3 py-4">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-48" />
            </div>
            <Skeleton className="h-6 w-16" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Skeleton className="h-3 w-16" /><Skeleton className="h-5 w-28" /></div>
            <div className="space-y-2"><Skeleton className="h-3 w-16" /><Skeleton className="h-5 w-28" /></div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
  if (!booking) return <div className="p-4 text-center text-muted-foreground py-20">{t("bookingDetail.notFound")}</div>;

  const nights = Math.round(
    (new Date(booking.check_out).getTime() - new Date(booking.check_in).getTime()) / 86400000
  );

  const primaryAction =
    booking.status === "confirmed"
      ? {
          label: t("bookingDetail.checkInGuest"),
          onClick: () => setCheckinDialogOpen(true),
          disabled: acting,
        }
      : booking.status === "checked-in"
        ? {
            label: t("bookingDetail.checkOutGuest"),
            onClick: () => setCheckoutDialogOpen(true),
            disabled: acting,
          }
        : null;

  const overflow: Array<{
    label: string;
    icon?: ReactNode;
    onClick: () => void;
    destructive?: boolean;
  }> = [];

  if (booking.status !== "cancelled" && booking.status !== "checked-out") {
    overflow.push({
      label: t("bookingDetail.cancelBooking"),
      icon: <Trash2 size={14} />,
      onClick: () => setCancelDialogOpen(true),
      destructive: true,
    });
  }
  if (booking.status === "cancelled" || booking.archived_at) {
    overflow.push({
      label: booking.archived_at
        ? t("bookings.actions.unarchive")
        : t("bookings.actions.archive"),
      icon: booking.archived_at ? <ArchiveRestore size={14} /> : <Archive size={14} />,
      onClick: () => setArchiveDialogOpen(true),
    });
  }
  try {
    const stayToken = generateGuideToken(booking.id);
    overflow.push({
      label: t("bookingDetail.openStayPortal"),
      icon: <ExternalLink size={14} />,
      onClick: () => window.open(
        `/stay/${booking.id}?token=${encodeURIComponent(stayToken)}`,
        "_blank",
        "noopener,noreferrer",
      ),
    });
  } catch {
    // Token mint failed (missing GUIDE_TOKEN_SECRET in env). Skip the menu item.
  }

  const bookingCurrency = currencyFor(booking.rooms?.property_id);

  // Tiered pricing breakdown (reused below)
  const pricingBreakdown = booking.rooms && (booking.rooms.base_guests || booking.rooms.extra_adult_fee || booking.rooms.child_fee) && nights > 0
    ? calculateRoomTotalLocal(
        {
          price: booking.rooms.price,
          base_guests: booking.rooms.base_guests,
          extra_adult_fee: booking.rooms.extra_adult_fee,
          child_fee: booking.rooms.child_fee,
          child_free_under_age: booking.rooms.child_free_under_age,
        },
        {
          adults: booking.adults ?? 2,
          children: booking.children ?? 0,
          children_under_age_count: booking.children_under_age_count ?? 0,
        },
        nights
      )
    : null;

  const hasBreakdown = pricingBreakdown
    && (pricingBreakdown.extra_adults_total > 0 || pricingBreakdown.paying_children_total > 0 || pricingBreakdown.free_children > 0);

  return (
    <>
      <div className="p-2 lg:p-0 max-w-2xl space-y-4">
        <BookingBackLink />

        <BookingStickyHeader
          bookingRef={booking.booking_ref}
          status={booking.status}
          primaryAction={primaryAction}
          overflow={overflow}
        />

        <StripeReconcileAlert
          visible={booking.status === "pending" && !!booking.stripe_checkout_session_id}
          reconciling={reconciling}
          onReconcile={handleReconcileStripe}
        />

        {booking.guests && <BookingIdentityCard guest={booking.guests} />}

        <BookingPaymentCard
          total={Number(booking.total) || 0}
          paid={Number(booking.paid) || 0}
          refunded={Math.max(0, Number((booking as { total_refunded?: number }).total_refunded) || 0)}
          refundedAt={(booking as { refunded_at?: string }).refunded_at ?? null}
          currency={bookingCurrency}
        />

        {(booking.status === "checked-in" || booking.status === "checked-out") &&
          Number(booking.paid) > 0 &&
          !booking.stripe_payment_intent_id &&
          !booking.pending_payment_method && (
            <SendReceiptButton
              bookingId={booking.id}
              guestEmail={booking.guests?.email ?? null}
              amount={Number(booking.paid) || 0}
              currency={bookingCurrency}
            />
          )}

        <BookingDatesCard
          checkInDate={booking.check_in}
          checkInTime={null}
          checkOutDate={booking.check_out}
          checkOutTime={null}
          metaLine={[
            booking.rooms?.name,
            `${nights} ${nights !== 1 ? t("bookings.nights") : t("bookings.night")}`,
            booking.adults !== undefined && booking.adults !== null
              ? (booking.children ?? 0) > 0
                ? t("guests.summary").replace("{adults}", String(booking.adults)).replace("{children}", String(booking.children))
                : t("guests.summaryAdultsOnly").replace("{adults}", String(booking.adults))
              : null,
            (() => {
              const ch = (booking.channel || "").toLowerCase().replace(/[\s.]/g, "_");
              const key = `channel.${ch === "walk_in" ? "walkIn" : ch}` as Parameters<typeof t>[0];
              const translated = t(key);
              return translated && !translated.startsWith("channel.")
                ? translated
                : (booking.channel || "").charAt(0).toUpperCase() + (booking.channel || "").slice(1);
            })(),
          ].filter(Boolean).join(" · ")}
        />

        {/* Tiered pricing breakdown */}
        {hasBreakdown && pricingBreakdown && (
          <Card>
            <CardContent className="space-y-1">
              <div className="text-sm text-muted-foreground uppercase tracking-wider font-medium mb-2">
                {t("bookingDetail.priceBreakdown")}
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  {booking.rooms?.name} · {nights} {nights !== 1 ? t("bookings.nights") : t("bookings.night")}
                </span>
                <span className="text-foreground">{formatMoney(pricingBreakdown.base, bookingCurrency)}</span>
              </div>
              {pricingBreakdown.extra_adults > 0 && pricingBreakdown.extra_adults_total > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    + {pricingBreakdown.extra_adults} {pricingBreakdown.extra_adults > 1 ? t("widget.review.extraAdults") : t("widget.review.extraAdult")}
                  </span>
                  <span className="text-foreground">{formatMoney(pricingBreakdown.extra_adults_total, bookingCurrency)}</span>
                </div>
              )}
              {pricingBreakdown.paying_children > 0 && pricingBreakdown.paying_children_total > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    + {pricingBreakdown.paying_children} {pricingBreakdown.paying_children > 1 ? t("widget.review.payingChildren") : t("widget.review.payingChild")}
                  </span>
                  <span className="text-foreground">{formatMoney(pricingBreakdown.paying_children_total, bookingCurrency)}</span>
                </div>
              )}
              {pricingBreakdown.free_children > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-success-foreground">
                    − {pricingBreakdown.free_children} {pricingBreakdown.free_children > 1 ? t("widget.review.payingChildren") : t("widget.review.payingChild")}
                    {booking.rooms?.child_free_under_age
                      ? ` (${t("widget.review.freeChildren").replace("{age}", String(booking.rooms.child_free_under_age))})`
                      : ""}
                  </span>
                  <span className="text-success-foreground">{formatMoney(0, bookingCurrency)}</span>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Extras + online city tax (both are charges; shown in the same card) */}
        {(Array.isArray(booking.extras) && booking.extras.length > 0) || (booking.city_tax_collect === "online" && Number(booking.city_tax_amount) > 0) ? (
          <Card>
            <CardContent className="space-y-1">
              {Array.isArray(booking.extras) && booking.extras.length > 0 && (
                <>
                  <div className="text-sm text-muted-foreground uppercase tracking-wider font-medium mb-2">{t("bookingDetail.extras")}</div>
                  {booking.extras.map((extra) => (
                    <div key={extra.id} className="flex justify-between text-base py-1">
                      <span className="text-foreground">{extra.name}</span>
                      <span className="font-semibold text-foreground">{formatMoney(extra.price, bookingCurrency)}</span>
                    </div>
                  ))}
                </>
              )}
              {/* Online city tax — included in booking.total (shown as a line, not additive) */}
              {booking.city_tax_collect === "online" && Number(booking.city_tax_amount) > 0 && (
                <div className="flex justify-between text-sm pt-1">
                  <span className="text-muted-foreground">{t("bookingDetail.cityTax")}</span>
                  <span className="text-foreground">{formatMoney(Number(booking.city_tax_amount), bookingCurrency)}</span>
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}

        {/* Onsite city tax — NOT included in total; amber notice so host doesn't mistake it as charged */}
        {booking.city_tax_collect === "onsite" && Number(booking.city_tax_amount) > 0 && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-700">
            {t("bookingDetail.cityTaxOnsite").replace("{amount}", formatMoney(Number(booking.city_tax_amount), bookingCurrency))}
          </div>
        )}

        <BookerCheckinShare
          bookingId={booking.id}
          guestName={booking.guests?.name ?? null}
          propertyName={booking.rooms?.name ?? null}
          precheckinCompleted={!!(booking as { precheckin_completed_at?: string | null }).precheckin_completed_at}
        />

        <BookingSection title={t("bookingDetail.documentsSection")}>
          <BankTransferPending bookingId={params.id as string} currency={bookingCurrency} />
          <AgreementCard bookingId={params.id as string} />
          <PaymentSchedule bookingId={params.id as string} currency={bookingCurrency} />
        </BookingSection>

        {booking.status !== "cancelled" && (
          <BookingSection
            title={t("bookingDetail.checkinInfo")}
            aside={
              <>
                <CheckinStatusBadge status={checkinSectionStatus.status} />
                <Badge variant="outline" className="text-xs">
                  {checkinSectionStatus.complete}/{checkinSectionStatus.total}
                </Badge>
              </>
            }
          >
            <BookingGuestsSection
              bookingId={params.id as string}
              onStatusChange={handleCheckinStatusChange}
            />
          </BookingSection>
        )}
      </div>

      {/* Cancel confirmation dialog */}
      <ResponsiveDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("bookingDetail.cancelConfirm")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {tu("bookingDetail.cancelDesc")}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <div className="flex flex-col gap-2 pt-2">
            <Button
              variant="destructive"
              className="w-full"
              disabled={acting}
              onClick={() => {
                setCancelDialogOpen(false);
                handleAction(cancelBooking, t("bookingDetail.bookingCancelled"));
              }}
            >
              {t("bookingDetail.cancelBooking")}
            </Button>
            <Button variant="outline" className="w-full" onClick={() => setCancelDialogOpen(false)}>
              {t("bookingDetail.keepBooking")}
            </Button>
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* Check-in confirmation dialog */}
      <ResponsiveDialog open={checkinDialogOpen} onOpenChange={setCheckinDialogOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("bookingDetail.confirmCheckIn").replace("{name}", booking.guests?.name || "")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {t("bookingDetail.willBeCheckedIn")}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setCheckinDialogOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={acting}
              onClick={() => {
                setCheckinDialogOpen(false);
                handleAction(checkInGuest, t("bookingDetail.guestCheckedIn"));
              }}
            >
              {t("bookingDetail.checkInGuest")}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* Check-out confirmation dialog */}
      <ResponsiveDialog open={checkoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("bookingDetail.confirmCheckOut").replace("{name}", booking.guests?.name || "")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {t("bookingDetail.willBeCheckedOut")}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setCheckoutDialogOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={acting}
              onClick={() => {
                setCheckoutDialogOpen(false);
                handleAction((id) => checkOutGuest(id, locale), t("bookingDetail.guestCheckedOut"));
              }}
            >
              {t("bookingDetail.checkOutGuest")}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* Archive / Restore confirmation dialog */}
      <ResponsiveDialog open={archiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {booking.archived_at
                ? t("bookings.unarchive.confirmTitle")
                : t("bookings.archive.confirmTitle")}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {booking.archived_at
                ? t("bookings.unarchive.confirmBody")
                : t("bookings.archive.confirmBody")}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setArchiveDialogOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={acting}
              onClick={async () => {
                if (!booking) return;
                setArchiveDialogOpen(false);
                setActing(true);
                try {
                  const result = booking.archived_at
                    ? await unarchiveBooking(booking.id)
                    : await archiveBooking(booking.id);
                  if (!result.ok) {
                    toast.error(
                      booking.archived_at
                        ? t("bookings.unarchive.toastError")
                        : t("bookings.archive.toastError"),
                    );
                    return;
                  }
                  toast.success(
                    booking.archived_at
                      ? t("bookings.unarchive.toastSuccess")
                      : t("bookings.archive.toastSuccess"),
                  );
                  router.push("/manager/bookings");
                } finally {
                  setActing(false);
                }
              }}
            >
              {booking.archived_at
                ? t("bookings.actions.unarchive")
                : t("bookings.actions.archive")}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}

// DocPreview, slugForFilename, buildDocFilename, translateDocType,
// detectKind — all removed alongside the legacy verification block.
// The host-side document viewer for the new flow lives in
// BookingGuestsSection (eye icon per guest, doc viewer dialog
// shipped with PR #218).
