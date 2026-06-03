"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ChevronRight, AlertTriangle } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

interface PendingReviewItem {
  bookingId: string;
  bookingRef: string;
  guestId: string;
  guestName: string;
  propertyName: string;
  checkIn: string;
  daysUntilCheckIn: number;
  faceMatchScore: number | null;
  livenessVerdict: "pass" | "fail" | "review" | null;
  aiVerificationStatus: string;
  isMinor: boolean;
}

function initials(name: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

const POLL_INTERVAL_MS = 60_000;

export function PendingReviewsWidget() {
  const { t } = useI18n();
  const router = useRouter();
  const [items, setItems] = useState<PendingReviewItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/manager/pending-reviews");
        if (!res.ok) {
          if (!cancelled) setItems([]);
          return;
        }
        const body = (await res.json()) as { items: PendingReviewItem[] };
        if (!cancelled) setItems(body.items);
      } catch {
        if (!cancelled) setItems([]);
      }
    };
    void load();
    const id = setInterval(() => void load(), POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  if (items === null || items.length === 0) return null;

  const hintFor = (n: number): string => {
    if (n === 0) return t("home.pendingReviews.itemHintToday");
    if (n > 0) return t("home.pendingReviews.itemHintFuture").replace("{n}", String(n));
    return t("home.pendingReviews.itemHintPast").replace("{n}", String(Math.abs(n)));
  };

  return (
    <Card className="border-warning-foreground/30 bg-warning/40">
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle size={16} className="text-warning-foreground" />
          <h3 className="text-sm font-semibold text-foreground">
            {t("home.pendingReviews.title")}
          </h3>
        </div>
        <div className="space-y-2">
          {items.map((item) => {
            const facePct =
              typeof item.faceMatchScore === "number"
                ? Math.round(item.faceMatchScore * 100)
                : null;
            const subline = [
              hintFor(item.daysUntilCheckIn),
              facePct !== null
                ? t("home.pendingReviews.faceScore").replace("{n}", String(facePct))
                : item.livenessVerdict === "review"
                  ? t("home.pendingReviews.livenessReview")
                  : null,
            ]
              .filter(Boolean)
              .join(" · ");
            const ariaLabel = `${item.guestName} — ${item.propertyName} — ${subline}`;
            return (
              <button
                key={item.guestId}
                type="button"
                onClick={() => router.push(`/manager/bookings/${item.bookingId}`)}
                aria-label={ariaLabel}
                className="flex w-full items-center gap-3 rounded-lg bg-card p-2 text-left hover:bg-accent transition-colors"
              >
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarFallback className="bg-foreground/10 text-xs font-semibold text-foreground">
                    {initials(item.guestName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {item.guestName}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      · {item.propertyName}
                    </span>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{subline}</p>
                </div>
                <ChevronRight
                  size={16}
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground"
                />
              </button>
            );
          })}
        </div>
        {items.length >= 10 && (
          <p className="text-xs text-muted-foreground">
            {t("home.pendingReviews.truncatedHint")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
