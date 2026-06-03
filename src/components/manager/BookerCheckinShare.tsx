"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Share2, Loader2, MessageCircle, Copy } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

interface Props {
  bookingId: string;
  guestName: string | null;
  propertyName?: string | null;
  precheckinCompleted: boolean;
}

/**
 * Manual booking flow: host has the customer on the phone, needs to
 * dispatch the self check-in magic link. Dropdown gives the host
 * WhatsApp + Copy link in a predictable surface — no OS share sheet
 * with AirDrop/Notes/Reminders/etc. that hosts will never use.
 *
 * Visibility: hidden once the booker submits pre-check-in.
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

  async function loadWizardUrl(): Promise<{
    wizardUrl: string;
    resolvedProperty: string;
    shareText: string;
  } | null> {
    const res = await fetch(`/api/manager/bookings/${bookingId}/booker-link`);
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
    const resolvedProperty = serverProperty ?? propertyName ?? "";
    const datesStr = checkIn && checkOut
      ? `${new Date(checkIn).toLocaleDateString("it-IT", { day: "numeric", month: "short" })} – ${new Date(checkOut).toLocaleDateString("it-IT", { day: "numeric", month: "short" })}`
      : "";
    const shareText = t("bookerShare.message")
      .replace("{name}", guestName ?? "")
      .replace("{property}", resolvedProperty)
      .replace("{dates}", datesStr);
    return { wizardUrl, resolvedProperty, shareText };
  }

  async function shareWhatsApp() {
    setLoading(true);
    try {
      const ctx = await loadWizardUrl();
      if (!ctx) return;
      const text = `${ctx.shareText} ${ctx.wizardUrl}`;
      window.open(
        `https://wa.me/?text=${encodeURIComponent(text)}`,
        "_blank",
        "noopener,noreferrer",
      );
    } finally {
      setLoading(false);
    }
  }

  async function copyLink() {
    setLoading(true);
    try {
      const ctx = await loadWizardUrl();
      if (!ctx) return;
      await navigator.clipboard.writeText(ctx.wizardUrl);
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              disabled={loading}
              size="icon"
              className="h-10 w-10 shrink-0 rounded-full"
              aria-label={t("bookerShare.shareCtaAria")}
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={shareWhatsApp}>
              <MessageCircle size={14} />
              {t("bookingDetail.shareWhatsApp")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={copyLink}>
              <Copy size={14} />
              {t("bookingDetail.copyLink")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardContent>
    </Card>
  );
}
