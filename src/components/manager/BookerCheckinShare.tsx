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
  /** Best-effort fallback used until the server response provides the
   *  authoritative property name. */
  propertyName: string | null;
}

/**
 * Manual booking flow: host on the phone with a guest, or the customer
 * walked in but doesn't have a smartphone handy. The host taps this
 * share button on the booking detail card and the OS share sheet pops
 * up — they pick WhatsApp / SMS / Mail / Notes and forward the magic
 * link. The booker then opens the link on their device and does the
 * self check-in (their own wizard + the per-companion dashboard).
 *
 * Uses navigator.share() when available (mobile + recent desktop).
 * Falls back to clipboard copy with a toast on platforms without
 * the Web Share API.
 */
export function BookerCheckinShare({ bookingId, guestName, propertyName }: Props) {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);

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
        } catch (err) {
          // AbortError = user dismissed; not an error worth notifying.
          if ((err as { name?: string }).name !== "AbortError") {
            await navigator.clipboard.writeText(wizardUrl);
            toast.success(t("bookerShare.copiedToast"));
          }
        }
      } else {
        await navigator.clipboard.writeText(wizardUrl);
        toast.success(t("bookerShare.copiedToast"));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-foreground">
            {t("bookerShare.label")}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("bookerShare.hint")}
          </p>
        </div>
        <Button onClick={handleShare} disabled={loading} className="shrink-0">
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />}
          {t("bookerShare.shareCta")}
        </Button>
      </CardContent>
    </Card>
  );
}
