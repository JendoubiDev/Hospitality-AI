"use client";

import { useState, useEffect, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { Star, AlertTriangle, CheckCircle2, Sparkles, Copy, Check, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/manager/PageHeader";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { ReviewResponseTool } from "@/components/manager/ReviewResponseTool";

type Review = {
  id: string;
  rating: number;
  comment: string | null;
  source: string;
  created_at: string;
  external_created_at: string | null;
  reviewer_name: string | null;
  reviewer_photo: string | null;
  reply_text: string | null;
  external_reply_id: string | null;
  guests: { name: string; email: string } | null;
  bookings: {
    booking_ref: string;
    check_in: string;
    check_out: string;
    rooms: { name: string } | null;
  } | null;
};

type Filter = "all" | "needs-response" | "month";
type SourceFilter = "all" | "bedly" | "google";

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} size={14} className={cn(s <= rating ? "text-amber-400 fill-amber-400" : "text-border")} />
      ))}
    </div>
  );
}

function GoogleBadge({ label }: { label: string }) {
  return (
    <Badge variant="outline" className="text-xs gap-1">
      <span className="font-bold" aria-hidden="true">G</span>
      {label}
    </Badge>
  );
}

function ReviewCard({ review }: { review: Review }) {
  const { t } = useI18n();
  const [aiResponse, setAiResponse] = useState("");
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showAi, setShowAi] = useState(false);

  const guest = Array.isArray(review.guests) ? review.guests[0] : review.guests;
  const booking = Array.isArray(review.bookings) ? review.bookings[0] : review.bookings;
  const room = booking?.rooms ? (Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms) : null;
  const isNegative = review.rating <= 3;
  const isGoogle = review.source === "google";
  const displayName = isGoogle ? (review.reviewer_name || t("reviews.sourceGoogle")) : (guest?.name || "Guest");
  const displayDate = isGoogle ? (review.external_created_at || review.created_at) : review.created_at;
  const hasReply = Boolean(review.reply_text || review.external_reply_id);

  const generateResponse = async () => {
    if (!review.comment) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/review-response", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewText: review.comment,
          rating: review.rating,
          tone: isNegative ? "apologetic" : "friendly",
        }),
      });
      const data = await res.json();
      if (data.response) setAiResponse(data.response);
      else toast.error(t("toast.generateFailed"));
    } catch {
      toast.error(t("toast.generateFailed"));
    }
    setGenerating(false);
  };

  const copyText = () => {
    navigator.clipboard.writeText(aiResponse);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card className={cn(isNegative && "border-destructive/30")}>
      <CardContent className="space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center shrink-0 overflow-hidden">
              {isGoogle && review.reviewer_photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={review.reviewer_photo} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-sm font-bold text-foreground">
                  {displayName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div>
              <div className="font-medium text-foreground text-sm">{displayName}</div>
              <div className="text-xs text-muted-foreground">
                {isGoogle
                  ? t("reviews.sourceGoogle")
                  : `${room?.name || "Room"}${booking ? ` · ${formatDate(booking.check_in)} - ${formatDate(booking.check_out)}` : ""}`}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Stars rating={review.rating} />
            {isNegative && (
              <Badge variant="destructive" className="text-xs">
                <AlertTriangle size={10} className="mr-1" /> {t("reviews.needsAttention")}
              </Badge>
            )}
            {!isNegative && (
              <Badge variant="secondary" className="text-xs">
                <CheckCircle2 size={10} className="mr-1" /> {t("reviews.positive")}
              </Badge>
            )}
          </div>
        </div>

        {/* Comment */}
        {review.comment && (
          <p className="text-sm text-foreground leading-relaxed">&ldquo;{review.comment}&rdquo;</p>
        )}

        {/* Meta */}
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            {formatDate(displayDate)} &middot; via
            {isGoogle ? <GoogleBadge label={t("reviews.sourceGoogle")} /> : <span>{review.source}</span>}
          </span>
          {!isGoogle && booking?.booking_ref && <span>#{booking.booking_ref}</span>}
        </div>

        {/* Already replied (read-only) */}
        {hasReply && (
          <div className="rounded-lg bg-muted/50 p-3 space-y-1">
            <div className="flex items-center gap-1 text-xs font-medium text-foreground">
              <CheckCircle2 size={12} className="text-success-foreground" /> {t("reviews.replied")}
            </div>
            {review.reply_text && (
              <p className="text-sm text-muted-foreground leading-relaxed">{review.reply_text}</p>
            )}
          </div>
        )}

        {/* AI Response */}
        {review.comment && (
          <>
            {!showAi && (
              <Button variant="outline" size="sm" onClick={() => { setShowAi(true); generateResponse(); }}>
                <Sparkles size={14} className="mr-1" /> {t("reviews.generateAI")}
              </Button>
            )}

            {showAi && (
              <div className="space-y-2 pt-2 border-t border-border">
                {generating ? (
                  <div className="flex items-center gap-2 py-4 justify-center text-sm text-muted-foreground">
                    <Spinner className="h-4 w-4" /> {t("reviews.generating")}
                  </div>
                ) : aiResponse ? (
                  <>
                    <div className="rounded-lg bg-muted/50 p-3">
                      <Textarea
                        value={aiResponse}
                        onChange={(e) => setAiResponse(e.target.value)}
                        rows={4}
                        className="border-0 bg-transparent p-0 focus-visible:ring-0 text-sm"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1" onClick={copyText}>
                        {copied ? <><Check size={12} className="mr-1 text-success-foreground" /> {t("reviews.copied")}</> : <><Copy size={12} className="mr-1" /> {t("common.copy")}</>}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={generateResponse}>
                        <RefreshCw size={12} className="mr-1" /> {t("reviews.regenerate")}
                      </Button>
                    </div>
                  </>
                ) : null}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function ReviewsPage() {
  const { t } = useI18n();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");

  useEffect(() => {
    fetch("/api/reviews-list")
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setReviews(data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    let list = reviews;
    if (sourceFilter === "google") list = list.filter((r) => r.source === "google");
    else if (sourceFilter === "bedly") list = list.filter((r) => r.source !== "google");

    if (filter === "needs-response") return list.filter((r) => r.rating <= 3);
    if (filter === "month") {
      const monthAgo = new Date();
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      return list.filter((r) => new Date(r.created_at) >= monthAgo);
    }
    return list;
  }, [reviews, filter, sourceFilter]);

  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : "0.0";

  const needsAttention = reviews.filter((r) => r.rating <= 3).length;

  if (loading) {
    return (
      <div className="p-2 lg:p-0 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="p-2 lg:p-0 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <PageHeader
            icon={Star}
            title={t("reviews.title")}
            trailing={<Badge variant="secondary">{reviews.length}</Badge>}
          />
          <div className="flex items-center gap-4 -mt-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Star size={14} className="text-amber-400 fill-amber-400" /> {avgRating} {t("reviews.average")}
            </span>
            {needsAttention > 0 && (
              <span className="flex items-center gap-1 text-destructive">
                <AlertTriangle size={14} /> {needsAttention} {t("reviews.needAttention")}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Source filter */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(["all", "bedly", "google"] as SourceFilter[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSourceFilter(s)}
            className={cn(
              "px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap",
              sourceFilter === s
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground bg-muted/50"
            )}
          >
            {s === "all" && t("reviews.filter.all")}
            {s === "bedly" && t("reviews.filter.bedly")}
            {s === "google" && t("reviews.filter.google")}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(["all", "needs-response", "month"] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={cn(
              "px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap",
              filter === f
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground bg-muted/50"
            )}
          >
            {f === "all" && t("reviews.all")}
            {f === "needs-response" && t("reviews.needsResponse")}
            {f === "month" && t("reviews.thisMonth")}
          </button>
        ))}
      </div>

      {/* Reviews list */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <Star size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground text-sm">{t("empty.reviewsTitle")}</h3>
            <p className="text-sm text-muted-foreground max-w-xs">{t("empty.reviewsDesc")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}

      {/* AI Review Response Tool */}
      <ReviewResponseTool />
    </div>
  );
}
