"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import StatusBadge from "@/components/manager/StatusBadge";
import { checkInGuest, checkOutGuest, cancelBooking } from "@/lib/actions/manager";
import { archiveBooking, unarchiveBooking } from "@/lib/actions/booking";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { AgreementCard } from "@/components/manager/AgreementCard";
import { PaymentSchedule } from "@/components/manager/PaymentSchedule";
import { BankTransferPending } from "@/components/manager/BankTransferPending";
import { BookingGuestsSection } from "@/components/manager/BookingGuestsSection";
import { BookerCheckinShare } from "@/components/manager/BookerCheckinShare";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import { ChevronRight, Check } from "lucide-react";
import { calculateRoomTotal as calculateRoomTotalLocal } from "@/lib/pricing/booking-total";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import Link from "next/link";

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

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
  precheckin_completed_at?: string | null;
  stripe_checkout_session_id?: string | null;
  stripe_payment_intent_id?: string | null;
  rooms: {
    name: string;
    emoji: string;
    type: string;
    price: number;
    size_sqm: number;
    photos: string[];
    base_guests?: number | null;
    extra_adult_fee?: number | null;
    child_fee?: number | null;
    child_free_under_age?: number | null;
  } | null;
  guests: { name: string; email: string; phone: string; email_verified?: boolean; phone_verified?: boolean; id_verified?: boolean; visits_count?: number } | null;
};

export default function BookingDetailPage() {
  const { t, locale } = useI18n();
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

  useEffect(() => {
    fetch(`/api/bookings-list/${params.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: BookingDetail | null) => {
        setBooking(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.id]);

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

  return (
    <div className="p-2 lg:p-0 max-w-2xl space-y-6">
      <nav className="flex items-center gap-1 text-sm" aria-label="Breadcrumb">
        <Link href="/manager/bookings" className="text-muted-foreground hover:text-foreground transition-colors">
          {t("nav.bookings")}
        </Link>
        <ChevronRight size={14} className="text-muted-foreground" />
        <span className="font-medium text-foreground">#{booking.booking_ref}</span>
      </nav>

      {/* Header: booking ref + status + actions */}
      <Card>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-muted-foreground uppercase tracking-wider font-medium">{t("bookingDetail.booking")}</div>
              <h2 className="text-lg font-semibold text-foreground">#{booking.booking_ref}</h2>
            </div>
            <StatusBadge status={booking.status} />
          </div>

          {/* Stripe reconcile fallback: when a booking is stuck in pending but
              we have a checkout session id on file, the host can verify with
              Stripe directly without waiting for / triaging a missed webhook
              event. Idempotent — safe to click any number of times. */}
          {booking.status === "pending" && booking.stripe_checkout_session_id && (
            <Alert>
              <AlertTitle>{t("bookingDetail.paymentPending")}</AlertTitle>
              <AlertDescription>
                {t("bookingDetail.paymentPendingDesc")}
                <div className="mt-3">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={reconciling}
                    onClick={handleReconcileStripe}
                  >
                    {reconciling ? "Verifying…" : "Verify with Stripe"}
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Guest + Room summary */}
          <div className="flex items-center gap-4 py-5 border-y border-border">
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-foreground">{booking.guests?.name}</div>
              <div className="text-base text-muted-foreground">
                {booking.rooms?.name} · {nights} {nights !== 1 ? t("bookings.nights") : t("bookings.night")} · <span>{
                  // Localise the channel name; fall back to a humanised raw value
                  // if a translation key isn't yet defined for that channel.
                  (() => {
                    const ch = (booking.channel || "").toLowerCase().replace(/[\s.]/g, "_");
                    const key = `channel.${ch === "walk_in" ? "walkIn" : ch}` as Parameters<typeof t>[0];
                    const translated = t(key);
                    return translated && !translated.startsWith("channel.")
                      ? translated
                      : (booking.channel || "").charAt(0).toUpperCase() + (booking.channel || "").slice(1);
                  })()
                }</span>
              </div>
              {/* #85 — guest count breakdown. Hide when the booking predates
                  the column (NULL) or has 0 children to avoid noise. */}
              {(booking.adults !== undefined && booking.adults !== null) && (
                <div className="text-sm text-muted-foreground mt-0.5">
                  {(booking.children ?? 0) > 0
                    ? t("guests.summary").replace("{adults}", String(booking.adults)).replace("{children}", String(booking.children))
                    : t("guests.summaryAdultsOnly").replace("{adults}", String(booking.adults))}
                </div>
              )}
              {/* Email + phone: verification status shown inline as a small
                  green check (only when verified). No standalone pill — the
                  contact value is the primary thing the host scans for. */}
              <div className="text-sm text-muted-foreground mt-0.5 break-all flex items-center gap-1.5">
                <span>{booking.guests?.email}</span>
                {booking.guests?.email_verified && (
                  <Check
                    size={12}
                    className="shrink-0 text-success-foreground"
                    aria-label={t("bookingDetail.verifiedEmail")}
                  />
                )}
              </div>
              {booking.guests?.phone && (
                <div className="text-sm text-muted-foreground flex items-center gap-1.5">
                  <span>{booking.guests.phone}</span>
                  {booking.guests?.phone_verified && (
                    <Check
                      size={12}
                      className="shrink-0 text-success-foreground"
                      aria-label={t("bookingDetail.verifiedPhone")}
                    />
                  )}
                </div>
              )}
              {/* Returning-guest indicator — kept as a pill because it carries
                  information that isn't visible elsewhere on the card.
                  Email / phone verification status is conveyed inline next to
                  the value (✓ icon). ID verification has its own dedicated
                  section below ("Verifica identità") so a third pill here
                  would be a duplicate. */}
              {booking.guests?.visits_count && booking.guests.visits_count > 1 && (
                <div className="mt-2">
                  <Badge variant="outline" className="text-xs">
                    Stay #{booking.guests.visits_count}
                  </Badge>
                </div>
              )}
            </div>
            <div className="text-right shrink-0 space-y-1">
              <div className="text-xl font-bold text-foreground">&euro;{booking.total}</div>
              {(() => {
                const paid = Number(booking.paid);
                const total = Number(booking.total);
                // total_refunded isn't in the type yet — read defensively so
                // a future column populated by the refund webhook surfaces here.
                const refunded = Math.max(0, Number((booking as { total_refunded?: number }).total_refunded) || 0);
                const fullyPaid = paid >= total && refunded === 0;
                return (
                  <>
                    <Badge variant={fullyPaid ? "success" : "warning"}>
                      {fullyPaid
                        ? t("bookingDetail.fullyPaid")
                        : t("bookingDetail.paidOf").replace("{paid}", String(paid)).replace("{total}", String(total))}
                    </Badge>
                    {refunded > 0 && (
                      <div className="text-xs text-muted-foreground mt-1">
                        {t("bookingDetail.refunded").replace("{amount}", String(refunded))}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-sm text-muted-foreground uppercase tracking-wider font-medium">{t("bookingDetail.checkIn")}</div>
              <div className="font-semibold text-foreground mt-1">{formatDate(booking.check_in)}</div>
              <div className="text-xs text-muted-foreground">{t("bookingDetail.afterCheckIn")}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground uppercase tracking-wider font-medium">{t("bookingDetail.checkOut")}</div>
              <div className="font-semibold text-foreground mt-1">{formatDate(booking.check_out)}</div>
              <div className="text-xs text-muted-foreground">{t("bookingDetail.beforeCheckOut")}</div>
            </div>
          </div>

          {/* Tiered pricing breakdown — only when the room has any
              tier setting populated. Otherwise we render nothing so
              flat-rate bookings stay clean. */}
          {booking.rooms && (booking.rooms.base_guests || booking.rooms.extra_adult_fee || booking.rooms.child_fee) && nights > 0 && (() => {
            const breakdown = calculateRoomTotalLocal(
              {
                price: booking.rooms!.price,
                base_guests: booking.rooms!.base_guests,
                extra_adult_fee: booking.rooms!.extra_adult_fee,
                child_fee: booking.rooms!.child_fee,
                child_free_under_age: booking.rooms!.child_free_under_age,
              },
              {
                adults: booking.adults ?? 2,
                children: booking.children ?? 0,
                children_under_age_count: booking.children_under_age_count ?? 0,
              },
              nights
            );
            if (breakdown.extra_adults_total === 0 && breakdown.paying_children_total === 0 && breakdown.free_children === 0) return null;
            return (
              <>
                <Separator />
                <div className="space-y-1">
                  <div className="text-sm text-muted-foreground uppercase tracking-wider font-medium mb-2">
                    {t("bookingDetail.priceBreakdown")}
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">
                      {booking.rooms.name} · {nights} {nights !== 1 ? t("bookings.nights") : t("bookings.night")}
                    </span>
                    <span className="text-foreground">&euro;{breakdown.base}</span>
                  </div>
                  {breakdown.extra_adults > 0 && breakdown.extra_adults_total > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        + {breakdown.extra_adults} {breakdown.extra_adults > 1 ? t("widget.review.extraAdults") : t("widget.review.extraAdult")}
                      </span>
                      <span className="text-foreground">&euro;{breakdown.extra_adults_total}</span>
                    </div>
                  )}
                  {breakdown.paying_children > 0 && breakdown.paying_children_total > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        + {breakdown.paying_children} {breakdown.paying_children > 1 ? t("widget.review.payingChildren") : t("widget.review.payingChild")}
                      </span>
                      <span className="text-foreground">&euro;{breakdown.paying_children_total}</span>
                    </div>
                  )}
                  {breakdown.free_children > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-success-foreground">
                        − {breakdown.free_children} {breakdown.free_children > 1 ? t("widget.review.payingChildren") : t("widget.review.payingChild")}
                        {booking.rooms.child_free_under_age
                          ? ` (${t("widget.review.freeChildren").replace("{age}", String(booking.rooms.child_free_under_age))})`
                          : ""}
                      </span>
                      <span className="text-success-foreground">&euro;0</span>
                    </div>
                  )}
                </div>
              </>
            );
          })()}

          {/* Extras */}
          {Array.isArray(booking.extras) && booking.extras.length > 0 && (
            <>
              <Separator />
              <div>
                <div className="text-sm text-muted-foreground uppercase tracking-wider font-medium mb-2">{t("bookingDetail.extras")}</div>
                {booking.extras.map((extra) => (
                  <div key={extra.id} className="flex justify-between text-base py-1">
                    <span className="text-foreground">{extra.name}</span>
                    <span className="font-semibold text-foreground">&euro;{extra.price}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Manual-booking share affordance — host on the phone with a
              guest (or in-person without a smartphone handy) taps the share
              button and forwards the self check-in magic link via WhatsApp /
              SMS / mail through the OS share sheet. */}
          <Separator />
          <BookerCheckinShare
            bookingId={booking.id}
            guestName={booking.guests?.name ?? null}
            propertyName={booking.rooms?.name ?? null}
            precheckinCompleted={booking.precheckin_completed_at != null}
          />

          {/* Per-guest manifest panel. Replaces the legacy "VERIFICA IDENTITÀ"
              + "Send verification link" block — guest collects manifest text
              once at check-in via the portal (epic #216), and the doc viewer
              eye icon (Ali's #218) lets the host inspect the optional ID
              image inline when present. */}
          <Separator />
          <BookingGuestsSection bookingId={booking.id} />

          {/* Police-registration manual download buttons removed —
              Alloggiati Web (.txt) and ROS 1000 are auto-submitted via
              SOAP from the cron when the host configures credentials in
              Settings → Property (epic #216 PR C+D, #218). The /api/
              alloggiati-export endpoint stays in place for hosts who
              need a one-off file (e.g. CSV for Switzerland), reachable
              via direct URL or the host's compliance dashboard once it
              ships, but it doesn't belong on every booking detail. */}

          {/* Rental Agreement */}
          <Separator />
          <BankTransferPending bookingId={params.id as string} />
          <AgreementCard bookingId={params.id as string} />
          <PaymentSchedule bookingId={params.id as string} />

          {/* Actions */}
          <Separator />
          <div className="flex gap-2">
        {booking.status === "confirmed" && (
          <Button
            disabled={acting}
            onClick={() => setCheckinDialogOpen(true)}
            className="flex-1 sm:flex-none"
          >
            {acting ? "..." : t("bookingDetail.checkInGuest")}
          </Button>
        )}
        {booking.status === "checked-in" && (
          <Button
            disabled={acting}
            onClick={() => setCheckoutDialogOpen(true)}
            className="flex-1 sm:flex-none"
          >
            {acting ? "..." : t("bookingDetail.checkOutGuest")}
          </Button>
        )}
        {booking.status !== "cancelled" && booking.status !== "checked-out" && (
          <Button
            variant="outline"
            disabled={acting}
            onClick={() => setCancelDialogOpen(true)}
            className="flex-1 sm:flex-none text-destructive border-destructive/30 hover:bg-destructive/5"
          >
            {acting ? "..." : t("bookingDetail.cancelBooking")}
          </Button>
        )}
        {/* Archive / Restore — soft-delete entry point on the detail page.
            Visible only when the booking is cancelled (eligible for archiving)
            or already archived (eligible for restoring). Active bookings are
            intentionally not archivable. */}
        {(booking.status === "cancelled" || booking.archived_at) && (
          <Button
            variant="outline"
            disabled={acting}
            onClick={() => setArchiveDialogOpen(true)}
            className="flex-1 sm:flex-none"
          >
            {booking.archived_at
              ? t("bookings.actions.unarchive")
              : t("bookings.actions.archive")}
          </Button>
        )}
          </div>
        </CardContent>
      </Card>

      {/* Cancel confirmation dialog */}
      <ResponsiveDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("bookingDetail.cancelConfirm")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {t("bookingDetail.cancelDesc")}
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

      {/* Archive / Restore confirmation dialog. On success: toast + redirect
          back to /manager/bookings — the row is gone from the active list,
          so staying here is disorienting. */}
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
    </div>
  );
}

// DocPreview, slugForFilename, buildDocFilename, translateDocType,
// detectKind — all removed alongside the legacy verification block.
// The host-side document viewer for the new flow lives in
// BookingGuestsSection (eye icon per guest, doc viewer dialog
// shipped with PR #218).
