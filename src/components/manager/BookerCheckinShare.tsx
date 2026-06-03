"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Share2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

interface Props {
  bookingId: string;
  guestName: string | null;
  /** Best-effort fallback. Server response is authoritative. */
  propertyName?: string | null;
  /** When true (booker has completed pre-check-in), the card is hidden. */
  precheckinCompleted: boolean;
}

/**
 * Manual booking flow: host has the customer on the phone, needs to
 * dispatch the self check-in magic link. One-tap Share opens the OS
 * share sheet → WhatsApp / Mail / Messages / Copy. Falls back to
 * clipboard + toast on platforms without Web Share API.
 *
 * Visibility: hidden once the booker submits pre-check-in (the link
 * is no longer actionable). The compliance section below remains the
 * surface for tracking companion progress.
 */
export function BookerCheckinShare({
  bookingId,
  guestName,
  propertyName,
  precheckinCompleted,
}: Props) {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);

  if (precheckinCompleted) return null;

  async function handleShare() {
    setLoading(true);
    try {
      const res = await fetch(`/api/manager/bookings/${bookingId}/booker-link`);
      if (!res.ok) {
        toast.error(t("bookerShare.errorToast"));
        return;
      }
      const { wizardUrl, propertyName: serverProperty } = (await res.json()) as {
        wizardUrl: string;
        propertyName: string | null;
      };
      const resolvedProperty = serverProperty ?? propertyName ?? "";
      const shareText = t("bookerShare.message")
        .replace("{name}", guestName ?? "")
        .replace("{property}", resolvedProperty);
      const title = resolvedProperty
        ? t("bookerShare.titleWithProperty").replace("{property}", resolvedProperty)
        : t("bookerShare.title");
      if (typeof navigator !== "undefined" && navigator.share) {
        try {
          await navigator.share({ title, text: shareText, url: wizardUrl });
          return;
        } catch (err) {
          if ((err as { name?: string }).name === "AbortError") return;
        }
      }
      await navigator.clipboard.writeText(wizardUrl);
      toast.success(t("bookerShare.copiedToast"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="bg-warning/40 border-warning-foreground/30">
      <CardContent className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-foreground">
            {t("bookingDetail.bookerShareCardTitle")}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("bookingDetail.bookerShareNotSent")}
          </p>
        </div>
        <Button
          onClick={handleShare}
          disabled={loading}
          size="icon"
          className="h-10 w-10 shrink-0 rounded-full"
          aria-label={t("bookerShare.shareCtaAria")}
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />}
        </Button>
      </CardContent>
    </Card>
  );
}
