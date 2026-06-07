"use client";

import { useEffect, useState, useCallback } from "react";
import { useI18n } from "@/lib/i18n/context";
import { CompliancePanel } from "@/components/manager/CompliancePanel";
import type { Locale } from "@/lib/i18n/translations";
import { Card, CardContent } from "@/components/ui/card";
import type { CheckinAggregateStatus } from "@/components/manager/CheckinStatusBadge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import {
  CheckCircle2,
  Send,
  Clock,
  AlertTriangle,
  UserCheck,
  Eye,
  Loader2,
  Download,
  Share2,
  Copy,
  ChevronDown,
  MessageCircle,
} from "lucide-react";
import { toast } from "sonner";

const LOCALE_BCP47: Record<Locale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

function initials(displayName: string): string {
  if (!displayName) return "?";
  const parts = displayName.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

interface BookingGuestRow {
  id: string;
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  sex: "M" | "F" | null;
  birth_date: string;
  nationality: string;
  birth_place_country: string | null;
  residence_country: string | null;
  doc_type:
    | "passport"
    | "identity_card"
    | "drivers_license"
    | "residence_permit"
    | null;
  doc_number: string | null;
  doc_issuing_country: string | null;
  is_minor: boolean;
  parent_guest_id: string | null;
  email: string | null;
  document_id: string | null;
  ai_verification_status:
    | "pending"
    | "verified"
    | "rejected"
    | "manual_review"
    | "manual_uploaded";
  face_verified: boolean | null;
  face_match_score: number | null;
  liveness_score: number | null;
  liveness_verdict: string | null;
  face_verified_by: "ai" | "manual" | null;
  face_verified_at: string | null;
  extracted_fields: Record<string, unknown> | null;
  consent_given_at: string | null;
  reminder_t3_sent_at: string | null;
  reminder_t1_sent_at: string | null;
  reminder_d0_sent_at: string | null;
  doc_upload_token: string | null;
  doc_upload_token_expires_at: string | null;
  created_at: string;
}

interface SelfieUrls {
  videoUrl: string | null;
  photoUrl: string | null;
}

interface DocUrls {
  frontUrl: string;
  backUrl: string | null;
  status: string;
}

/**
 * Per-booking guest manifest panel for the manager booking detail.
 * Renders one row per guest with text-completeness status pill and
 * (when applicable) doc-upload status as a secondary signal.
 *
 * Manifest text is the legal gate (TULPS Art. 109 / Alloggiati Web —
 * see epic #216). Document image upload is optional anti-fraud only;
 * the cron releases the access code as soon as the text is complete.
 */
export function BookingGuestsSection({
  bookingId,
  onStatusChange,
}: {
  bookingId: string;
  /** Lifted-up callback so the page can render the section header pill + counter. */
  onStatusChange?: (status: CheckinAggregateStatus, completeCount: number, total: number) => void;
}) {
  const { t, locale } = useI18n();
  const [guests, setGuests] = useState<BookingGuestRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const [actionInFlight, setActionInFlight] = useState<string | null>(null);
  const [docDialog, setDocDialog] = useState<{ guestName: string; urls: DocUrls } | null>(null);
  const [docLoading, setDocLoading] = useState<string | null>(null);
  const [selfieDialog, setSelfieDialog] = useState<{ guestName: string; urls: SelfieUrls } | null>(null);
  const [selfieLoading, setSelfieLoading] = useState<string | null>(null);
  const fetchManifest = useCallback(() => {
    setLoading(true);
    fetch(`/api/manager/bookings/${encodeURIComponent(bookingId)}/guests`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || "Failed");
        setGuests(json.guests as BookingGuestRow[]);
        const guestRows = json.guests as BookingGuestRow[];
        onStatusChange?.(
          (json.checkinStatus as CheckinAggregateStatus | undefined) ?? "pending",
          guestRows.filter(isManifestComplete).length,
          guestRows.length,
        );
      })
      .catch(() => setGuests([]))
      .finally(() => setLoading(false));
  }, [bookingId, onStatusChange]);

  useEffect(() => {
    fetchManifest();
  }, [fetchManifest]);

  const needsResetBeforeShare = (g: BookingGuestRow): boolean =>
    g.face_verified === false;

  async function resetForResubmit(guestId: string): Promise<boolean> {
    try {
      const res = await fetch(
        `/api/manager/bookings/${encodeURIComponent(bookingId)}/guests/${encodeURIComponent(guestId)}/reset-for-resubmit`,
        { method: "POST" },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(body.error ?? "Reset failed");
        return false;
      }
      fetchManifest();
      return true;
    } catch {
      toast.error("Reset failed");
      return false;
    }
  }

  const handleResend = async (guestId: string) => {
    const g = guests?.find((x) => x.id === guestId);
    if (g && needsResetBeforeShare(g)) {
      const ok = await resetForResubmit(guestId);
      if (!ok) return;
    }
    setActionInFlight(`resend-${guestId}`);
    try {
      const res = await fetch(
        `/api/manager/bookings/${encodeURIComponent(bookingId)}/guests/${encodeURIComponent(guestId)}/resend`,
        { method: "POST" },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      toast.success(t("bookingDetail.toastResent"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to resend");
    } finally {
      setActionInFlight(null);
    }
  };

  const handleMarkManual = async (guestId: string) => {
    setActionInFlight(`manual-${guestId}`);
    try {
      const res = await fetch(
        `/api/manager/bookings/${encodeURIComponent(bookingId)}/guests/${encodeURIComponent(guestId)}/mark-manual`,
        { method: "POST" },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      toast.success(t("bookingDetail.toastCaptured"));
      fetchManifest();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setActionInFlight(null);
    }
  };

  const handleViewSelfie = async (guest: BookingGuestRow) => {
    setSelfieLoading(guest.id);
    try {
      const res = await fetch(
        `/api/manager/bookings/${encodeURIComponent(bookingId)}/guests/${encodeURIComponent(guest.id)}/selfie`,
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load selfie");
      setSelfieDialog({ guestName: guest.full_name, urls: json as SelfieUrls });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load selfie");
    } finally {
      setSelfieLoading(null);
    }
  };

  const buildGuestDocUrl = (token: string): string => {
    if (typeof window === "undefined") return `/guest-doc/${token}`;
    return `${window.location.origin}/guest-doc/${token}`;
  };

  const handleCopyLink = async (g: BookingGuestRow) => {
    if (needsResetBeforeShare(g)) {
      const ok = await resetForResubmit(g.id);
      if (!ok) return;
    }
    if (!g.doc_upload_token) return;
    const link = buildGuestDocUrl(g.doc_upload_token);
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t("bookingDetail.linkCopied"));
    } catch {
      toast.info(link);
    }
  };

  const handleShareWhatsApp = async (g: BookingGuestRow) => {
    if (needsResetBeforeShare(g)) {
      const ok = await resetForResubmit(g.id);
      if (!ok) return;
    }
    if (!g.doc_upload_token) return;
    const link = buildGuestDocUrl(g.doc_upload_token);
    const text = t("bookingDetail.shareWhatsAppText").replace("{link}", link);
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  async function fetchBookerLink(): Promise<{ wizardUrl: string; shareText: string } | null> {
    const res = await fetch(`/api/manager/bookings/${encodeURIComponent(bookingId)}/booker-link`);
    if (!res.ok) {
      toast.error(t("bookerShare.errorToast"));
      return null;
    }
    const { wizardUrl, propertyName: serverProperty, checkIn, checkOut } = (await res.json()) as {
      wizardUrl: string;
      propertyName: string | null;
      checkIn: string | null;
      checkOut: string | null;
    };
    const datesStr = checkIn && checkOut
      ? `${new Date(checkIn).toLocaleDateString("it-IT", { day: "numeric", month: "short" })} – ${new Date(checkOut).toLocaleDateString("it-IT", { day: "numeric", month: "short" })}`
      : "";
    return {
      wizardUrl,
      shareText: t("bookerShare.message")
        .replace("{name}", "")
        .replace("{property}", serverProperty ?? "")
        .replace("{dates}", datesStr)
        .trim(),
    };
  }

  const handleBookerShareWhatsApp = async (g: BookingGuestRow) => {
    if (needsResetBeforeShare(g)) {
      const ok = await resetForResubmit(g.id);
      if (!ok) return;
    }
    const ctx = await fetchBookerLink();
    if (!ctx) return;
    const text = `${ctx.shareText} ${ctx.wizardUrl}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const handleBookerCopyLink = async (g: BookingGuestRow) => {
    if (needsResetBeforeShare(g)) {
      const ok = await resetForResubmit(g.id);
      if (!ok) return;
    }
    const ctx = await fetchBookerLink();
    if (!ctx) return;
    try {
      await navigator.clipboard.writeText(ctx.wizardUrl);
      toast.success(t("bookerShare.copiedToast"));
    } catch {
      toast.info(ctx.wizardUrl);
    }
  };

  const handleViewDoc = async (guest: BookingGuestRow) => {
    setDocLoading(guest.id);
    try {
      const res = await fetch(
        `/api/manager/bookings/${encodeURIComponent(bookingId)}/guests/${encodeURIComponent(guest.id)}/doc`,
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load document");
      setDocDialog({ guestName: guest.full_name, urls: json as DocUrls });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load document");
    } finally {
      setDocLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner /> {t("bookingDetail.loadingManifest")}
      </div>
    );
  }

  // Empty manifest (legacy booking pre-#195 or single-person stay) —
  // render nothing. The booker's verification still shows above this
  // panel via the existing verificationStatus block.
  if (!guests || guests.length === 0) return null;

  return (
    <>
      <div className="space-y-3">
        {/* "Export Alloggiati Web" button removed — Alloggiati submission
            is auto-handled via SOAP from the cron when the host configures
            credentials in Settings → Property (epic #216 PR C). The
            /api/manager/bookings/[id]/alloggiati-export endpoint stays
            for SOAP-failure fallbacks (reachable via direct URL). */}

        <div className="space-y-2">
          {guests.map((g) => {
            const displayName =
              (g.first_name && g.last_name && `${g.first_name} ${g.last_name}`) ||
              g.full_name ||
              "Guest";
            const textComplete = isManifestComplete(g);
            const isVerified =
              g.ai_verification_status === "verified" ||
              g.ai_verification_status === "manual_uploaded";
            const isPendingDoc =
              !g.is_minor &&
              !isVerified &&
              !g.document_id &&
              !!g.doc_upload_token;
            const isFailedAfterUpload =
              !g.is_minor &&
              g.face_verified === false &&
              !!g.doc_upload_token;
            const isBooker = !g.is_minor && !g.doc_upload_token;
            const isBookerFailedNeedsResend =
              isBooker && g.face_verified === false;
            // Minor guests: expandable accordion showing anagraphic fields only.
            // No BiometricPanel, no action row, no DocStatusBadge.
            if (g.is_minor) {
              const expanded = expandedIds.has(g.id);
              const isPlaceholder =
                g.birth_date === "1900-01-01" && (g.nationality === "XX" || g.nationality === "");
              return (
                <Card key={g.id} className="bg-card shadow-none">
                  <CardContent className="space-y-3">
                    <button
                      type="button"
                      onClick={() => !isPlaceholder && toggleExpand(g.id)}
                      className="flex w-full items-center gap-3 text-left"
                    >
                      <Avatar className="h-10 w-10 shrink-0">
                        <AvatarFallback className="bg-foreground/10 text-sm font-semibold text-foreground">
                          {initials(displayName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {displayName}
                          </p>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {isPlaceholder
                            ? t("bookingDetail.awaitingData")
                            : (
                              <>
                                {new Date(g.birth_date).toLocaleDateString(
                                  LOCALE_BCP47[locale],
                                  { day: "numeric", month: "short", year: "numeric" },
                                )}
                                {" · "}
                                {g.nationality}
                                {" · "}
                                <span className="text-info-foreground">
                                  {t("bookingDetail.fieldMinor")}
                                </span>
                              </>
                            )}
                        </p>
                      </div>
                      <ManifestBadge complete={textComplete} isMinor={true} />
                      {!isPlaceholder && (
                        <ChevronDown
                          size={18}
                          className={
                            "shrink-0 text-muted-foreground transition-transform " +
                            (expanded ? "rotate-180" : "")
                          }
                        />
                      )}
                    </button>

                    {expanded && !isPlaceholder && (
                      <MinorAnagraphicFields guest={g} />
                    )}
                  </CardContent>
                </Card>
              );
            }

            // Adult guests: full accordion with chevron and collapsible body.
            const expanded = expandedIds.has(g.id);
            const isPlaceholder =
              g.birth_date === "1900-01-01" && (g.nationality === "XX" || g.nationality === "");
            return (
              <Card key={g.id} className="bg-card shadow-none">
                <CardContent className="space-y-3">
                  {/* Identity row — always visible; clicking toggles accordion. */}
                  <button
                    type="button"
                    onClick={() => toggleExpand(g.id)}
                    className="flex w-full items-center gap-3 text-left"
                  >
                    <Avatar className="h-10 w-10 shrink-0">
                      <AvatarFallback className="bg-foreground/10 text-sm font-semibold text-foreground">
                        {initials(displayName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {displayName}
                        </p>
                        {g.doc_upload_token === null && (
                          <Badge variant="outline" className="text-xs font-normal shrink-0">
                            {t("bookingDetail.bookerTag")}
                          </Badge>
                        )}
                        <DocStatusBadge status={g.ai_verification_status} hasDocument={!!g.document_id} isPlaceholder={isPlaceholder} />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {g.birth_date === "1900-01-01" && (g.nationality === "XX" || g.nationality === "")
                          ? t("bookingDetail.awaitingData")
                          : (
                            <>
                              {new Date(g.birth_date).toLocaleDateString(
                                LOCALE_BCP47[locale],
                                { day: "numeric", month: "short", year: "numeric" },
                              )}
                              {" · "}
                              {g.nationality}
                            </>
                          )}
                      </p>
                    </div>
                    <ManifestBadge complete={textComplete} isMinor={false} />
                    <ChevronDown
                      size={18}
                      className={"shrink-0 text-muted-foreground transition-transform " + (expanded ? "rotate-180" : "")}
                    />
                  </button>

                  {/* Collapsible content — compliance fields, biometrics, action row. */}
                  {expanded && (
                    <>
                      {/* Compliance fields (when text data is complete) */}
                      {textComplete && (
                        <ComplianceFields guest={g} />
                      )}

                      {/* Biometric panel — face/liveness decision + Vedi doc/selfie. */}
                      {g.face_verified_at && (
                        <BiometricPanel
                          guest={g}
                          tt={t}
                          locale={locale}
                          onViewSelfie={() => handleViewSelfie(g)}
                          onViewDoc={() => handleViewDoc(g)}
                          selfieLoading={selfieLoading === g.id}
                          docLoading={docLoading === g.id}
                        />
                      )}

                      {/* Action row: single Share CTA (when there's a pending
                          doc-upload link) + overflow menu with secondary actions.
                          For verified guests the row collapses to the status badge
                          only — no isolated buttons. */}
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* If a doc was uploaded but the AI hasn't run yet, surface
                            the view-doc button independently of the BiometricPanel
                            (the panel only shows up once face_verified_at is set). */}
                        {!g.face_verified_at && g.document_id && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={docLoading === g.id}
                            onClick={() => handleViewDoc(g)}
                          >
                            {docLoading === g.id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <Eye size={14} />
                            )}
                            {t("bookingDetail.viewDoc")}
                          </Button>
                        )}
                        <div className="ml-auto flex items-center gap-2">
                          {(isPendingDoc || isFailedAfterUpload) && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  size="icon"
                                  className="h-9 w-9"
                                  aria-label={t("bookingDetail.share")}
                                  title={t("bookingDetail.share")}
                                >
                                  <Share2 size={16} />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  disabled={actionInFlight === `resend-${g.id}`}
                                  onClick={() => handleResend(g.id)}
                                >
                                  <Send size={14} />
                                  {actionInFlight === `resend-${g.id}`
                                    ? t("bookingDetail.sending")
                                    : t("bookingDetail.sendReminder")}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleShareWhatsApp(g)}>
                                  <MessageCircle size={14} />
                                  {t("bookingDetail.shareWhatsApp")}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleCopyLink(g)}>
                                  <Copy size={14} />
                                  {t("bookingDetail.copyLink")}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                          {isBookerFailedNeedsResend && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  size="icon"
                                  className="h-9 w-9"
                                  aria-label={t("bookingDetail.share")}
                                  title={t("bookingDetail.share")}
                                >
                                  <Share2 size={16} />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleBookerShareWhatsApp(g)}>
                                  <MessageCircle size={14} />
                                  {t("bookingDetail.shareWhatsApp")}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleBookerCopyLink(g)}>
                                  <Copy size={14} />
                                  {t("bookingDetail.copyLink")}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                          {!isVerified && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="icon"
                                    variant="outline"
                                    className="h-9 w-9"
                                    disabled={actionInFlight === `manual-${g.id}`}
                                    onClick={() => handleMarkManual(g.id)}
                                    aria-label={t("bookingDetail.markCaptured")}
                                  >
                                    {actionInFlight === `manual-${g.id}` ? (
                                      <Loader2 size={16} className="animate-spin" />
                                    ) : (
                                      <UserCheck size={16} />
                                    )}
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  {t("bookingDetail.markCaptured")}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
        {/* Trailing <Separator /> removed — the page already renders a
            <Separator /> AFTER this component, and stacking two created
            a visible double divider line. */}

        {/* Per-authority compliance status — shows protocol numbers once
            data has been submitted to Questura / ROS 1000. For CH properties
            the panel renders the Meldewesen variant instead, whose "ready"
            badge needs manifest completeness — derived here with the same
            per-guest rule the row badges use (all guests text-complete). */}
        <CompliancePanel
          bookingId={bookingId}
          manifestComplete={(guests ?? []).length > 0 && (guests ?? []).every(isManifestComplete)}
        />
      </div>

      {/* Document preview dialog */}
      <ResponsiveDialog open={!!docDialog} onOpenChange={(open) => { if (!open) setDocDialog(null); }}>
        <ResponsiveDialogContent className="max-w-lg">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {t("bookingDetail.docDialogTitle").replace("{name}", docDialog?.guestName ?? "")}
            </ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          {docDialog && (
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{t("bookingDetail.docFront")}</p>
                  <Button asChild size="sm" variant="outline">
                    <a
                      href={docDialog.urls.frontUrl}
                      download={`${docDialog.guestName.replace(/\s+/g, "_")}-front.jpg`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Download size={12} />
                      {t("bookingDetail.download")}
                    </a>
                  </Button>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={docDialog.urls.frontUrl}
                  alt={t("bookingDetail.docFront")}
                  className="w-full rounded-lg border border-border object-contain max-h-80"
                />
              </div>
              {docDialog.urls.backUrl && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{t("bookingDetail.docBack")}</p>
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={docDialog.urls.backUrl}
                        download={`${docDialog.guestName.replace(/\s+/g, "_")}-back.jpg`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Download size={12} />
                        {t("bookingDetail.download")}
                      </a>
                    </Button>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={docDialog.urls.backUrl}
                    alt={t("bookingDetail.docBack")}
                    className="w-full rounded-lg border border-border object-contain max-h-80"
                  />
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {t("bookingDetail.docLinksExpire")}
              </p>
            </div>
          )}
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* Selfie video / photo dialog — used by the BiometricPanel View
          button. Video stream is the primary surface (3-sec MediaRecorder
          clip from /save-docs); selfie_photo is a still fallback. */}
      <ResponsiveDialog
        open={!!selfieDialog}
        onOpenChange={(o) => !o && setSelfieDialog(null)}
      >
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {t("bookingDetail.selfieDialogTitle").replace(
                "{name}",
                selfieDialog?.guestName ?? "",
              )}
            </ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          {selfieDialog && (
            <div className="space-y-4 pt-2">
              {selfieDialog.urls.videoUrl && (
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                    {t("bookingDetail.selfieVideo")}
                  </p>
                  <video
                    src={selfieDialog.urls.videoUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full rounded-lg border border-border bg-black max-h-96 min-h-[200px]"
                  >
                    <source src={selfieDialog.urls.videoUrl} type="video/webm" />
                    <source src={selfieDialog.urls.videoUrl} type="video/mp4" />
                  </video>
                  <p className="text-sm text-muted-foreground">
                    {t("bookingDetail.videoLoadIssue")}{" "}
                    <a
                      href={selfieDialog.urls.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline"
                    >
                      {t("bookingDetail.openInNewTabAria")}
                    </a>
                  </p>
                </div>
              )}
              {selfieDialog.urls.photoUrl && (
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                    {t("bookingDetail.selfiePhoto")}
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selfieDialog.urls.photoUrl}
                    alt={t("bookingDetail.selfiePhoto")}
                    className="w-full rounded-lg border border-border object-contain max-h-80"
                  />
                  <p className="text-sm text-muted-foreground">
                    {t("bookingDetail.selfiePhotoHint")}
                  </p>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {t("bookingDetail.docLinksExpire")}
              </p>
            </div>
          )}
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}

/**
 * BiometricPanel — surfaces the AI face-match decision and lets the host
 * manually inspect the selfie video. Shown when face_verified_at is set
 * on the guest row (extract-doc or PR #301 manifest PATCH path).
 */
function BiometricPanel({
  guest,
  tt,
  locale,
  onViewSelfie,
  onViewDoc,
  selfieLoading,
  docLoading,
}: {
  guest: BookingGuestRow;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  locale: Locale;
  onViewSelfie: () => void;
  onViewDoc: () => void;
  selfieLoading: boolean;
  docLoading: boolean;
}) {
  const score = guest.face_match_score;
  const verified = guest.face_verified;
  const verifiedBy = guest.face_verified_by;
  const verifiedAt = guest.face_verified_at;
  const percent = typeof score === "number" ? Math.round(score * 100) : null;
  const livenessPercent =
    typeof guest.liveness_score === "number" ? Math.round(guest.liveness_score * 100) : null;
  // DS tokens drive the tone — destructive on fail, warning on review,
  // success on pass — so theme overrides (Airbnb Rausch, future white-label)
  // apply automatically. Replaces the previous emerald/red/amber Tailwind
  // hardcodes.
  const tone =
    verified === true
      ? "border-success-foreground/30 bg-success/40 text-foreground"
      : verified === false
        ? "border-destructive/30 bg-destructive/10 text-foreground"
        : "border-warning-foreground/30 bg-warning/40 text-foreground";
  return (
    <div className={`rounded-lg border px-3 py-2.5 text-sm space-y-1.5 ${tone}`}>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-medium">
          {tt("bookingDetail.biometricLabel")}
        </span>
        <Badge variant="outline" className="bg-background text-foreground text-xs">
          {verifiedBy === "manual"
            ? tt("bookingDetail.biometricByManual")
            : tt("bookingDetail.biometricByAi")}
        </Badge>
        {percent !== null && (
          <span className="text-sm font-semibold">
            {tt("bookingDetail.biometricFaceMatch")} · {percent}%
          </span>
        )}
        {livenessPercent !== null && (
          <span className="text-sm font-semibold">
            {tt("bookingDetail.biometricLiveness")} · {livenessPercent}%
          </span>
        )}
        <span className="text-sm">
          {verified === true
            ? tt("bookingDetail.biometricVerdictPass")
            : verified === false
              ? tt("bookingDetail.biometricVerdictFail")
              : tt("bookingDetail.biometricVerdictReview")}
        </span>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {verifiedAt && (
          <span className="text-sm text-muted-foreground">
            {new Date(verifiedAt).toLocaleString(LOCALE_BCP47[locale])}
          </span>
        )}
        <div className="ml-auto flex gap-2">
          {guest.document_id && (
            <Button
              size="sm"
              variant="outline"
              className="bg-background"
              disabled={docLoading}
              onClick={onViewDoc}
            >
              {docLoading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Eye size={14} />
              )}
              {tt("bookingDetail.viewDoc")}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="bg-background"
            disabled={selfieLoading}
            onClick={onViewSelfie}
          >
            {selfieLoading ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Eye size={14} />
            )}
            {tt("bookingDetail.viewSelfie")}
          </Button>
        </div>
      </div>
      {verified === false && (
        <p className="text-xs text-muted-foreground">
          {tt("bookingDetail.biometricFailHint")}
        </p>
      )}
      {verified === null && (
        <p className="text-xs text-muted-foreground">
          {tt("bookingDetail.biometricReviewHint")}
        </p>
      )}
    </div>
  );
}

/**
 * Adults need the full TULPS / Alloggiati set: split name + sex + birth
 * country + residence country + doc type/number/issuing. Minors only
 * need name + DOB + nationality (anagraphic-only).
 *
 * NOTE: same name, different semantic from `isBookingFullyReady` in
 * `src/lib/booking-guests/state.ts`. This one checks per-guest TULPS
 * anagraphic completeness for the host's "Dati completi" badge. The
 * funnel-state gate (terminal *_done) used by access-info release lives
 * in the shared lib. Don't unify — they answer different questions.
 */
function isManifestComplete(g: BookingGuestRow): boolean {
  if (!g.first_name || !g.last_name) {
    // Allow legacy rows with only full_name to count if no compliance
    // fields are expected from them (pre-PR #213 bookings).
    if (!g.full_name) return false;
  }
  if (!g.birth_date || !g.nationality) return false;
  // Reject placeholder rows seeded by ensureCompanionPlaceholders.
  // They have birth_date = '1900-01-01' AND nationality in {'XX', ''}.
  if (g.birth_date === "1900-01-01" && (g.nationality === "XX" || g.nationality === "")) {
    return false;
  }
  if (g.is_minor) return true;
  if (!g.sex || !g.birth_place_country || !g.residence_country) return false;
  if (!g.doc_type || !g.doc_number || !g.doc_issuing_country) return false;
  return true;
}

const COUNTRY_LABEL: Record<string, string> = {
  IT: "🇮🇹 Italy",
  CH: "🇨🇭 Switzerland",
  DE: "🇩🇪 Germany",
  FR: "🇫🇷 France",
  AT: "🇦🇹 Austria",
  ES: "🇪🇸 Spain",
  GB: "🇬🇧 United Kingdom",
  NL: "🇳🇱 Netherlands",
  BE: "🇧🇪 Belgium",
  PT: "🇵🇹 Portugal",
  IE: "🇮🇪 Ireland",
  DK: "🇩🇰 Denmark",
  SE: "🇸🇪 Sweden",
  NO: "🇳🇴 Norway",
  FI: "🇫🇮 Finland",
  PL: "🇵🇱 Poland",
  US: "🇺🇸 USA",
  CA: "🇨🇦 Canada",
};
const DOC_KEY: Record<string, string> = {
  passport: "bookingDetail.docPassport",
  identity_card: "bookingDetail.docIdCard",
  drivers_license: "bookingDetail.docDriversLicense",
  residence_permit: "bookingDetail.docResidencePermit",
};

function ComplianceFields({ guest }: { guest: BookingGuestRow }) {
  const { t } = useI18n();
  const country = (code: string | null) =>
    code ? (COUNTRY_LABEL[code.toUpperCase()] ?? code.toUpperCase()) : "—";
  const sexLabel = guest.sex === "M" ? t("bookingDetail.sexMale") : guest.sex === "F" ? t("bookingDetail.sexFemale") : "—";
  const docKey = guest.doc_type ? DOC_KEY[guest.doc_type] : null;
  const doc = docKey ? t(docKey as Parameters<typeof t>[0]) : (guest.doc_type ?? "—");
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm text-muted-foreground border-t border-border pt-2">
      <div>
        <span className="font-medium">{t("bookingDetail.fieldSex")}:</span> {sexLabel}
      </div>
      <div>
        <span className="font-medium">{t("bookingDetail.fieldBornIn")}:</span> {country(guest.birth_place_country)}
      </div>
      <div>
        <span className="font-medium">{t("bookingDetail.fieldResidence")}:</span> {country(guest.residence_country)}
      </div>
      <div>
        <span className="font-medium">{doc}:</span>{" "}
        <span className="font-mono">{guest.doc_number ?? "—"}</span>
        {guest.doc_issuing_country && (
          <> · {country(guest.doc_issuing_country)}</>
        )}
      </div>
    </div>
  );
}

/**
 * Anagraphic-only field grid for minor guests.
 * Mirrors ComplianceFields layout but omits doc fields (minors have none).
 */
function MinorAnagraphicFields({ guest }: { guest: BookingGuestRow }) {
  const { t } = useI18n();
  const country = (code: string | null) =>
    code ? (COUNTRY_LABEL[code.toUpperCase()] ?? code.toUpperCase()) : "—";
  const sexLabel =
    guest.sex === "M"
      ? t("bookingDetail.sexMale")
      : guest.sex === "F"
        ? t("bookingDetail.sexFemale")
        : "—";
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm text-muted-foreground border-t border-border pt-2">
      <div>
        <span className="font-medium">{t("bookingDetail.fieldSex")}:</span> {sexLabel}
      </div>
      <div>
        <span className="font-medium">{t("bookingDetail.fieldBornIn")}:</span>{" "}
        {country(guest.birth_place_country)}
      </div>
    </div>
  );
}

function ManifestBadge({
  complete,
  isMinor,
}: {
  complete: boolean;
  isMinor: boolean;
}) {
  const { t } = useI18n();
  if (complete) {
    return (
      <Badge variant="success" className="text-xs">
        <CheckCircle2 size={10} className="mr-1" />
        {isMinor ? t("bookingDetail.anagraphicOK") : t("bookingDetail.manifestComplete")}
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-xs">
      <Clock size={10} className="mr-1" />
      {t("bookingDetail.docAwaiting")}
    </Badge>
  );
}

function DocStatusBadge({
  status,
  hasDocument,
  isPlaceholder,
}: {
  status: BookingGuestRow["ai_verification_status"];
  hasDocument: boolean;
  isPlaceholder: boolean;
}) {
  const { t } = useI18n();
  if (!hasDocument && status === "pending") return null; // No optional doc, no badge clutter.
  // Hide success badges when anagraphic data is still placeholder — the
  // host would see "Documento verificato" green AND "In attesa dei dati"
  // grey simultaneously, which is incoherent.
  if (isPlaceholder && (status === "verified" || status === "manual_uploaded")) {
    return null;
  }
  switch (status) {
    case "verified":
      return (
        <Badge variant="success" className="text-xs">
          <CheckCircle2 size={10} className="mr-1" />
          {t("bookingDetail.docVerified")}
        </Badge>
      );
    case "manual_uploaded":
      return (
        <Badge variant="success" className="text-xs">
          <UserCheck size={10} className="mr-1" />
          {t("bookingDetail.docCaptured")}
        </Badge>
      );
    case "manual_review":
      return (
        <Badge variant="warning" className="text-xs">
          <AlertTriangle size={10} className="mr-1" />
          {t("bookingDetail.docReview")}
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="destructive" className="text-xs">
          <AlertTriangle size={10} className="mr-1" />
          {t("bookingDetail.docRejected")}
        </Badge>
      );
    default:
      return null;
  }
}
