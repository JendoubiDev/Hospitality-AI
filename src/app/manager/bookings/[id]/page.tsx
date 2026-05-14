"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import StatusBadge from "@/components/manager/StatusBadge";
import { checkInGuest, checkOutGuest, cancelBooking } from "@/lib/actions/manager";
import { createVerificationRequest, getVerificationStatus, approveVerification } from "@/lib/actions/verification";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { AgreementCard } from "@/components/manager/AgreementCard";
import { PaymentSchedule } from "@/components/manager/PaymentSchedule";
import { BankTransferPending } from "@/components/manager/BankTransferPending";
import { BookingGuestsSection } from "@/components/manager/BookingGuestsSection";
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
import { ChevronRight, Shield, Send, Eye, CheckCircle2, RefreshCw, Check, FileText, Download, ExternalLink, Copy, AlertTriangle } from "lucide-react";
import { calculateRoomTotal as calculateRoomTotalLocal } from "@/lib/pricing/booking-total";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { InfoPopover } from "@/components/manager/InfoPopover";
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
  const [verificationStatus, setVerificationStatus] = useState<{
    verified_at: string | null;
    doc_type?: string;
    doc_number?: string;
    nationality?: string;
    front_photo?: string;
    back_photo?: string;
    created_at?: string;
  } | null>(null);
  const [showDocPreview, setShowDocPreview] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [refreshingVerification, setRefreshingVerification] = useState(false);
  const [approvingVerification, setApprovingVerification] = useState(false);
  const [reconciling, setReconciling] = useState(false);

  useEffect(() => {
    fetch(`/api/bookings-list/${params.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: BookingDetail | null) => {
        setBooking(data);
        if (data) {
          getVerificationStatus(data.id).then(setVerificationStatus);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.id]);

  const handleRefreshVerification = async () => {
    if (!booking) return;
    setRefreshingVerification(true);
    const fresh = await getVerificationStatus(booking.id);
    setVerificationStatus(fresh);
    setRefreshingVerification(false);
  };

  const handleApproveVerification = async () => {
    if (!booking) return;
    setApprovingVerification(true);
    const result = await approveVerification(booking.id);
    if (result.success || result.alreadyVerified) {
      const fresh = await getVerificationStatus(booking.id);
      setVerificationStatus(fresh);
      toast.success(t("bookingDetail.identityApproved"));
      setShowDocPreview(false);
    } else if (result.error) {
      toast.error(t("bookingDetail.approveError"));
    }
    setApprovingVerification(false);
  };

  const handleCopyDocNumber = async () => {
    if (!verificationStatus?.doc_number) return;
    try {
      await navigator.clipboard.writeText(verificationStatus.doc_number);
      toast.success(t("bookingDetail.numberCopied"));
    } catch {
      // Browsers without clipboard permission — silent fall-through is fine
      // because the number is still visible on screen for manual copy.
    }
  };

  const handleSendVerification = async () => {
    if (!booking) return;
    setSendingVerification(true);
    const result = await createVerificationRequest(booking.id);
    setSendingVerification(false);
    if (result.success || result.alreadyVerified) {
      setVerificationSent(true);
      toast.success(
        result.alreadyVerified
          ? t("bookingDetail.verifyAlreadyDone")
          : result.resent
            ? t("bookingDetail.verifyResent")
            : t("bookingDetail.verifySent")
      );
    } else if (result.error) {
      toast.error(result.error);
    }
  };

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
        toast.success("Booking confirmed via Stripe");
      } else if (data.alreadyConfirmed) {
        toast.success("Already confirmed");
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
      toast.error("Action failed. Please try again.");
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
              <AlertTitle>Payment status pending</AlertTitle>
              <AlertDescription>
                If the guest paid but the booking is still pending, verify with Stripe to confirm.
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
            <div className="h-10 w-10 rounded-full bg-accent flex items-center justify-center shrink-0 text-sm font-bold text-accent-foreground">
              {(booking.guests?.name || "G").split(" ").map((n: string) => n[0]).join("")}
            </div>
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

          {/* Verification */}
          <Separator />
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield size={16} className={verificationStatus?.verified_at ? "text-primary" : "text-muted-foreground"} />
                <span className="text-sm text-muted-foreground uppercase tracking-wider font-medium">{t("bookingDetail.idVerification")}</span>
                <InfoPopover
                  title={t("bookingDetail.howIdWorks")}
                  steps={[t("bookingDetail.idStep1"), t("bookingDetail.idStep2"), t("bookingDetail.idStep3"), t("bookingDetail.idStep4")]}
                  note={t("bookingDetail.idNote")}
                />
                {/* Status pill — only shown when there's nothing else to
                    convey on the right (no submitted/verified state). */}
                {!verificationStatus?.verified_at &&
                 !verificationStatus?.front_photo &&
                 !verificationSent && (
                  <Badge variant="secondary" className="text-xs">{t("bookingDetail.notVerified")}</Badge>
                )}
              </div>
              {/* 4 states, in order of precedence:
                  1. verified_at set                     → "Verified"
                  2. front_photo set, verified_at null   → "Pending review" (guest
                                                            submitted, AI low confidence
                                                            or auto-verify off; manager
                                                            decides manually)
                  3. guest_documents row exists OR sent  → "Link sent" — derived from
                                                            the row's existence so the
                                                            state survives a refresh,
                                                            with verificationSent as the
                                                            in-session fallback before
                                                            the next status fetch.
                  4. nothing happened yet                → "Send verification" CTA */}
              {verificationStatus?.verified_at ? (
                <div className="flex items-center gap-2">
                  <Badge variant="success">
                    {t("common.verified")} · {verificationStatus.nationality}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground"
                    disabled={refreshingVerification}
                    onClick={handleRefreshVerification}
                    aria-label={t("bookingDetail.refreshStatus")}
                  >
                    <RefreshCw size={12} className={refreshingVerification ? "animate-spin" : undefined} />
                  </Button>
                </div>
              ) : verificationStatus?.front_photo ? (
                <div className="flex items-center gap-2">
                  <Badge variant="warning">
                    <Shield size={10} className="mr-1" />
                    {t("bookingDetail.pendingReview")}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground"
                    disabled={refreshingVerification}
                    onClick={handleRefreshVerification}
                    aria-label={t("bookingDetail.refreshStatus")}
                  >
                    <RefreshCw size={12} className={refreshingVerification ? "animate-spin" : undefined} />
                  </Button>
                </div>
              ) : (verificationStatus || verificationSent) ? (
                <div className="flex items-center gap-2">
                  <Badge variant="success" className="text-xs">
                    <CheckCircle2 size={10} className="mr-1" />
                    {t("bookingDetail.linkSent")}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs h-7 text-muted-foreground"
                    disabled={sendingVerification}
                    onClick={handleSendVerification}
                  >
                    <RefreshCw size={12} />
                    {t("bookingDetail.resend")}
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={sendingVerification}
                  onClick={handleSendVerification}
                >
                  <Send size={14} />
                  {sendingVerification ? "..." : t("bookingDetail.sendVerification")}
                </Button>
              )}
            </div>

            {/* Document preview */}
            {verificationStatus?.front_photo && (
              <div className="mt-3 flex items-start gap-3 rounded-lg bg-muted/30 p-3">
                <button
                  onClick={() => setShowDocPreview(true)}
                  className="h-16 w-16 rounded-lg overflow-hidden border border-border shrink-0 hover:opacity-80 transition-opacity flex items-center justify-center bg-muted/50"
                >
                  {/* PDFs can't render in <img>; show a doc icon thumbnail
                      and route the user to the full preview dialog. */}
                  {verificationStatus.front_photo.startsWith("data:application/pdf") ? (
                    <FileText size={28} className="text-primary" />
                  ) : (
                    // Plain <img> rather than next/image: data URLs need
                    // `unoptimized` and remote-host whitelisting we don't
                    // need for a 64×64 inline preview.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={verificationStatus.front_photo} alt={t("bookingDetail.idDocument")} className="w-full h-full object-cover" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-medium text-foreground">
                    {translateDocType(verificationStatus.doc_type, t)}
                  </span>
                  {verificationStatus.doc_number && (
                    <div className="text-xs text-muted-foreground mt-0.5">
                      No. {verificationStatus.doc_number}
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {verificationStatus.nationality}
                    {verificationStatus.verified_at && (
                      <> · {t("common.verified")} {new Date(verificationStatus.verified_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</>
                    )}
                  </div>
                  <Button
                    variant="link"
                    size="sm"
                    className="h-auto p-0 mt-1"
                    onClick={() => setShowDocPreview(true)}
                  >
                    <Eye size={12} /> {t("bookingDetail.viewDocument")}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* #195 — Per-guest manifest panel. Renders nothing for legacy
               bookings without booking_guests rows or single-person stays
               where the booker covers the manifest alone. */}
          <Separator />
          <BookingGuestsSection bookingId={booking.id} />

          {/* Compliance export — download police-registration files.
              Shown for all bookings; the host chooses the format that
              matches their country.  Files are generated server-side at
              download time so they always reflect the latest guest data. */}
          <Separator />
          <div>
            <div className="flex items-center gap-2 mb-3">
              <FileText size={16} className="text-muted-foreground" />
              <span className="text-sm text-muted-foreground uppercase tracking-wider font-medium">
                Police Registration
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/alloggiati-export?bookingId=${booking.id}&format=txt`}
                download
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground shadow-sm hover:bg-accent transition-colors"
              >
                <Download size={13} />
                Alloggiati Web (.txt)
              </a>
              <a
                href={`/api/alloggiati-export?bookingId=${booking.id}&format=xml`}
                download
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground shadow-sm hover:bg-accent transition-colors"
              >
                <Download size={13} />
                SIBA (.xml)
              </a>
              <a
                href={`/api/alloggiati-export?bookingId=${booking.id}&format=csv`}
                download
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground shadow-sm hover:bg-accent transition-colors"
              >
                <Download size={13} />
                Register (.csv)
              </a>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              .txt for Italy (Alloggiati Web) · .xml for Portugal (SIBA / SEF) · .csv for Switzerland &amp; Cape Verde
            </p>
          </div>

          {/* Document preview dialog */}
          <ResponsiveDialog open={showDocPreview} onOpenChange={setShowDocPreview}>
            <ResponsiveDialogContent className="max-w-3xl flex flex-col max-h-[90vh]">
              <ResponsiveDialogHeader>
                {/* pr-8 reserves room for the Radix close (X) button so the
                    badge never overlaps it on narrow viewports. */}
                <div className="flex items-center gap-2 flex-wrap pr-8">
                  <ResponsiveDialogTitle>{t("bookingDetail.idDocument")}</ResponsiveDialogTitle>
                  <Badge
                    variant={verificationStatus?.verified_at ? "success" : "warning"}
                    className="text-xs"
                  >
                    {verificationStatus?.verified_at ? t("common.verified") : t("bookingDetail.pendingReview")}
                  </Badge>
                </div>
                {verificationStatus?.created_at && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("bookingDetail.submittedOn").replace(
                      "{date}",
                      new Date(verificationStatus.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                    )}
                  </p>
                )}
              </ResponsiveDialogHeader>
              <div className="space-y-5 overflow-y-auto flex-1 min-h-0 px-1">
                <div className="grid gap-5 md:grid-cols-2">
                  {verificationStatus?.front_photo && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{t("bookingDetail.front")}</p>
                      <DocPreview
                        dataUrl={verificationStatus.front_photo}
                        altLabel={t("bookingDetail.altFront")}
                        downloadFilename={buildDocFilename(booking?.guests?.name, "front", verificationStatus.doc_number)}
                        loadingLabel={t("bookingDetail.previewLoading")}
                        unavailableLabel={t("bookingDetail.previewUnavailable")}
                        unavailableHint={t("bookingDetail.previewUnavailableHint")}
                        openLabel={t("bookingDetail.openInNewTab")}
                        openAriaLabel={t("bookingDetail.openInNewTabAria")}
                        downloadLabel={t("bookingDetail.download")}
                      />
                    </div>
                  )}
                  {verificationStatus?.back_photo && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{t("bookingDetail.back")}</p>
                      <DocPreview
                        dataUrl={verificationStatus.back_photo}
                        altLabel={t("bookingDetail.altBack")}
                        downloadFilename={buildDocFilename(booking?.guests?.name, "back", verificationStatus.doc_number)}
                        loadingLabel={t("bookingDetail.previewLoading")}
                        unavailableLabel={t("bookingDetail.previewUnavailable")}
                        unavailableHint={t("bookingDetail.previewUnavailableHint")}
                        openLabel={t("bookingDetail.openInNewTab")}
                        openAriaLabel={t("bookingDetail.openInNewTabAria")}
                        downloadLabel={t("bookingDetail.download")}
                      />
                    </div>
                  )}
                </div>
                <div className="rounded-lg border border-border bg-muted/30 divide-y divide-border">
                  <div className="flex justify-between items-center text-sm px-3 py-2.5">
                    <span className="text-muted-foreground">{t("common.type")}</span>
                    <span className="font-medium text-foreground">{translateDocType(verificationStatus?.doc_type, t)}</span>
                  </div>
                  {verificationStatus?.doc_number && (
                    <div className="flex justify-between items-center text-sm px-3 py-2.5">
                      <span className="text-muted-foreground">{t("common.number")}</span>
                      <span className="flex items-center gap-1">
                        <span className="font-medium text-foreground">{verificationStatus.doc_number}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground"
                          onClick={handleCopyDocNumber}
                          aria-label={t("bookingDetail.copyNumber")}
                        >
                          <Copy size={12} />
                        </Button>
                      </span>
                    </div>
                  )}
                  {verificationStatus?.nationality && (
                    <div className="flex justify-between items-center text-sm px-3 py-2.5">
                      <span className="text-muted-foreground">{t("common.nationality")}</span>
                      <span className="font-medium text-foreground">{verificationStatus.nationality}</span>
                    </div>
                  )}
                </div>
              </div>
              <ResponsiveDialogFooter>
                <Button variant="outline" onClick={() => setShowDocPreview(false)}>
                  {t("common.close")}
                </Button>
                {!verificationStatus?.verified_at && verificationStatus?.front_photo && (
                  <Button
                    onClick={handleApproveVerification}
                    disabled={approvingVerification}
                  >
                    <Check size={14} />
                    {approvingVerification ? "…" : t("bookingDetail.approveIdentity")}
                  </Button>
                )}
              </ResponsiveDialogFooter>
            </ResponsiveDialogContent>
          </ResponsiveDialog>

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
    </div>
  );
}

/**
 * Renders a guest document submitted as a base64 data URL.
 * Branches on MIME: images get a Next/Image, PDFs get an iframe pointed
 * at a blob URL (Chrome blocks data: URI PDFs in <object>/<embed> tags
 * for security since 2020 — blob URLs are the documented workaround).
 *
 * Always offers a "Download" affordance so the host can open the doc
 * in a fresh tab if the inline preview fails.
 */
function slugForFilename(s: string | undefined | null): string {
  if (!s) return "";
  return s
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function buildDocFilename(
  guestName: string | undefined | null,
  side: "front" | "back",
  docNumber: string | undefined | null
): string {
  // We don't know yet if it's pdf or jpg — extension is appended at download
  // time inside DocPreview based on the data URL's mime type.
  const guest = slugForFilename(guestName) || "guest";
  const num = slugForFilename(docNumber);
  return num ? `${guest}-${num}-${side}` : `${guest}-${side}`;
}

function translateDocType(
  raw: string | undefined,
  t: (key: TranslationKey) => string
): string {
  if (!raw) return "—";
  // Strict mapping over the enum vocabulary; legacy/unknown rows fall back
  // to the generic "Document" label rather than leaking a raw enum value.
  if (raw === "passport") return t("bookingDetail.docType.passport");
  if (raw === "id_card") return t("bookingDetail.docType.id_card");
  if (raw === "driving_license") return t("bookingDetail.docType.driving_license");
  return t("bookingDetail.docType.other");
}

// Inspect the first few bytes of a binary buffer and decide what we're
// actually looking at. Trusting the data URL's MIME prefix has burned us:
// some uploads arrive as `data:application/octet-stream;base64,…` even
// when the bytes are a PDF or a JPEG, and the wrong <img>/<iframe> branch
// then renders a permanent broken-image state.
function detectKind(bytes: Uint8Array): { kind: "pdf" | "jpg" | "png" | "unknown"; mime: string; ext: string } {
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { kind: "pdf", mime: "application/pdf", ext: "pdf" };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { kind: "jpg", mime: "image/jpeg", ext: "jpg" };
  }
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { kind: "png", mime: "image/png", ext: "png" };
  }
  return { kind: "unknown", mime: "application/octet-stream", ext: "bin" };
}

function DocPreview({
  dataUrl,
  altLabel,
  downloadFilename,
  loadingLabel,
  unavailableLabel,
  unavailableHint,
  openLabel,
  openAriaLabel,
  downloadLabel,
}: {
  dataUrl: string;
  altLabel: string;
  downloadFilename: string;
  loadingLabel: string;
  unavailableLabel: string;
  unavailableHint: string;
  openLabel: string;
  openAriaLabel: string;
  downloadLabel: string;
}) {
  // Decode data URL → blob URL eagerly via lazy state init so we never
  // setState inside an effect. Browsers treat data: URLs as cross-origin
  // in an <iframe>, so PDFs need a real blob URL to render — and images
  // get the same treatment so "Download" carries a filename.
  const [decoded] = useState<{ url: string | null; kind: ReturnType<typeof detectKind>["kind"]; ext: string; error: boolean }>(() => {
    if (typeof window === "undefined") return { url: null, kind: "unknown", ext: "bin", error: false };
    const [header, b64] = dataUrl.split(",");
    if (!header || !b64) return { url: null, kind: "unknown", ext: "bin", error: true };
    try {
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const detected = detectKind(bytes);
      const url = URL.createObjectURL(new Blob([bytes], { type: detected.mime }));
      return { url, kind: detected.kind, ext: detected.ext, error: detected.kind === "unknown" };
    } catch (err) {
      console.error("[DocPreview] Failed to convert data URL to blob:", err);
      return { url: null, kind: "unknown", ext: "bin", error: true };
    }
  });
  const [imgError, setImgError] = useState(false);
  const blobUrl = decoded.url;
  const renderError = decoded.error || imgError;
  const isPdf = decoded.kind === "pdf";

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  const filename = `${downloadFilename}.${decoded.ext}`;

  return (
    <div className="space-y-2">
      <div className="rounded-lg overflow-hidden border border-border bg-muted/20 flex items-center justify-center h-[40vh] min-h-[220px]">
        {!blobUrl && !renderError && (
          <div className="text-center text-sm text-muted-foreground px-4">
            <FileText size={24} className="mx-auto mb-1.5 text-primary" />
            {loadingLabel}
          </div>
        )}
        {renderError && (
          <div className="text-center text-sm text-muted-foreground px-4">
            <AlertTriangle size={24} className="mx-auto mb-1.5 text-warning" />
            <div className="font-medium text-foreground">{unavailableLabel}</div>
            <div className="mt-0.5 text-xs">{unavailableHint}</div>
          </div>
        )}
        {blobUrl && !renderError && isPdf && (
          <iframe
            src={blobUrl}
            className="w-full h-full bg-card"
            title={altLabel}
          />
        )}
        {blobUrl && !renderError && !isPdf && (
          // Plain <img> rather than next/image: data URLs from Supabase are
          // already inlined, and next/image refuses arbitrary base64 hosts
          // unless `unoptimized` is set. onError catches the rare case where
          // magic-number detection succeeded but the image still fails to
          // decode (truncated upload, etc).
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={blobUrl}
            alt={altLabel}
            className="w-full h-full object-contain"
            onError={() => setImgError(true)}
          />
        )}
      </div>
      {blobUrl && !renderError && (
        <div className="flex items-center gap-1.5">
          <Button asChild variant="outline" size="sm">
            <a href={blobUrl} target="_blank" rel="noopener noreferrer" aria-label={openAriaLabel}>
              <ExternalLink size={14} /> {openLabel}
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={blobUrl} download={filename}>
              <Download size={14} /> {downloadLabel}
            </a>
          </Button>
        </div>
      )}
      {renderError && blobUrl && (
        <Button asChild variant="outline" size="sm">
          <a href={blobUrl} download={filename}>
            <Download size={14} /> {downloadLabel}
          </a>
        </Button>
      )}
    </div>
  );
}
