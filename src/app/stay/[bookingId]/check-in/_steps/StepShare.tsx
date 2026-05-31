"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Copy, Share2, CheckCircle2, Clock, AlertTriangle, MessageCircle } from "lucide-react";
import { toast } from "sonner";

interface GuestLink {
  guestId: string;
  fullName: string;
  token: string | null;
  status: string;
  alreadyUploaded: boolean;
}

interface StepShareProps {
  bookingId: string;
  token: string;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  onContinue: () => void;
}

const POLL_INTERVAL_MS = 30_000;

export function StepShare({ bookingId, token, tt, onContinue }: StepShareProps) {
  const [guests, setGuests] = useState<GuestLink[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchGuests = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/stay/${bookingId}/guest-links?token=${encodeURIComponent(token)}`,
      );
      if (res.ok) {
        const data = (await res.json()) as GuestLink[];
        setGuests(data);
      }
    } catch {
      // soft-fail — stale data is fine for the share screen
    } finally {
      setLoading(false);
    }
  }, [bookingId, token]);

  useEffect(() => {
    void fetchGuests();
    const id = setInterval(() => { void fetchGuests(); }, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [fetchGuests]);

  const buildLink = (guestToken: string): string => {
    if (typeof window === "undefined") return `/guest-doc/${guestToken}`;
    return `${window.location.origin}/guest-doc/${guestToken}`;
  };

  const handleCopy = async (guestToken: string) => {
    try {
      await navigator.clipboard.writeText(buildLink(guestToken));
      toast.success(tt("wizard.share.copied"));
    } catch {
      // Clipboard API denied (e.g. non-secure context) — prompt user manually.
      toast.info(buildLink(guestToken));
    }
  };

  const handleShare = async (guestToken: string, fullName: string) => {
    if (typeof navigator === "undefined" || !navigator.share) return;
    try {
      await navigator.share({
        title: tt("wizard.share.shareTitle"),
        text: tt("wizard.share.shareText").replace("{name}", fullName),
        url: buildLink(guestToken),
      });
    } catch {
      // Share cancelled or rejected — no toast needed
    }
  };

  const canShare = typeof navigator !== "undefined" && Boolean(navigator.share);

  const handleWhatsApp = (guestToken: string, fullName: string) => {
    const link = buildLink(guestToken);
    const text = tt("wizard.share.shareText").replace("{name}", fullName);
    const url = `https://wa.me/?text=${encodeURIComponent(`${text}\n${link}`)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <Card>
      <CardContent className="py-6 space-y-6">
        {/* Header */}
        <div className="space-y-1.5">
          <h2 className="text-xl font-semibold text-foreground">
            {tt("wizard.share.title")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.share.subtitle")}
          </p>
        </div>

        {/* How-it-works instructions */}
        <ol className="space-y-2">
          {[
            tt("wizard.share.how1"),
            tt("wizard.share.how2"),
            tt("wizard.share.how3"),
          ].map((text, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {i + 1}
              </span>
              <span className="text-sm text-foreground pt-0.5">{text}</span>
            </li>
          ))}
        </ol>

        {/* Guest list */}
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : (
          <ul className="space-y-3">
            {guests.map((g) => (
              <li
                key={g.guestId}
                className="rounded-xl border border-border bg-muted/30 p-4 space-y-3"
              >
                {/* Name + status row */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground text-sm">{g.fullName}</span>
                  <Badge
                    variant={g.alreadyUploaded ? "default" : "outline"}
                    className="shrink-0 gap-1 text-xs"
                  >
                    {g.alreadyUploaded ? (
                      <CheckCircle2 size={11} />
                    ) : (
                      <Clock size={11} />
                    )}
                    {g.alreadyUploaded
                      ? tt("wizard.share.submitted")
                      : tt("wizard.share.pending")}
                  </Badge>
                </div>

                {/* Action buttons */}
                {g.token ? (
                  <div className="flex gap-2 flex-wrap">
                    {/* WhatsApp — most common way to share in Europe */}
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 gap-1.5 min-w-[120px] text-green-700 border-green-300 hover:bg-green-50"
                      onClick={() => handleWhatsApp(g.token!, g.fullName)}
                    >
                      <MessageCircle size={14} />
                      {tt("wizard.share.whatsapp")}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 gap-1.5 min-w-[100px]"
                      onClick={() => void handleCopy(g.token!)}
                    >
                      <Copy size={14} />
                      {tt("wizard.share.copyLink")}
                    </Button>
                    {canShare && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 gap-1.5"
                        onClick={() => void handleShare(g.token!, g.fullName)}
                      >
                        <Share2 size={14} />
                        {tt("wizard.share.share")}
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {tt("wizard.share.noToken")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}

        {/* Pending warning — shown when any companion hasn't uploaded yet.
            Non-blocking (booker can proceed) but explains the manifest gate. */}
        {!loading && guests.some((g) => !g.alreadyUploaded) && (
          <Alert variant="warning">
            <AlertTriangle size={16} />
            <AlertDescription className="text-xs">
              {tt("wizard.share.pendingWarning").replace(
                "{n}",
                String(guests.filter((g) => !g.alreadyUploaded).length),
              )}
            </AlertDescription>
          </Alert>
        )}

        {/* Footer note */}
        <p className="text-xs text-muted-foreground leading-relaxed">
          {tt("wizard.share.footer")}
        </p>

        {/* Continue — not blocked on others completing */}
        <Button className="w-full" onClick={onContinue}>
          {tt("wizard.continue")}
        </Button>
      </CardContent>
    </Card>
  );
}
