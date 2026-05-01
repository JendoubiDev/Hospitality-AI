"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Star, ExternalLink, CheckCircle2, Heart } from "lucide-react";
import { cn } from "@/lib/utils";

interface BookingInfo {
  propertyName: string;
  propertyPhoto: string | null;
  guestName: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  googleReviewLink: string | null;
}

export default function ReviewPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const bookingId = params.bookingId as string;
  const token = searchParams.get("token") || "";

  const [info, setInfo] = useState<BookingInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [shouldPromptGoogle, setShouldPromptGoogle] = useState(false);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);

  useEffect(() => {
    // Fetch booking info for display
    fetch(`/api/review-info?bookingId=${bookingId}&token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error();
        setInfo(data);
        if (data.alreadyReviewed) setAlreadyReviewed(true);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [bookingId, token]);

  const handleSubmit = async () => {
    if (rating === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, token, rating, comment }),
      });
      const data = await res.json();
      if (res.ok) {
        setSubmitted(true);
        setShouldPromptGoogle(data.shouldPromptGoogle);
      }
    } catch {}
    setSubmitting(false);
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (alreadyReviewed) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-6 text-center space-y-4">
            <CheckCircle2 size={48} className="text-success-foreground mx-auto" />
            <h1 className="text-xl font-bold text-foreground">Already reviewed</h1>
            <p className="text-muted-foreground">You have already submitted a review for this stay. Thank you!</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // After submission — thank you + Google prompt
  if (submitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-6 text-center space-y-5">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full bg-success flex items-center justify-center">
                <Heart size={32} className="text-white" />
              </div>
            </div>

            {shouldPromptGoogle && info?.googleReviewLink ? (
              <>
                <h1 className="text-2xl font-bold text-foreground">Thank you!</h1>
                <p className="text-muted-foreground">
                  Your feedback means the world to us. Would you mind sharing your experience on Google? It helps other travelers discover {info.propertyName}.
                </p>
                <Button className="w-full" asChild>
                  <a href={info.googleReviewLink} target="_blank" rel="noopener noreferrer">
                    <ExternalLink size={16} /> Leave a Google review
                  </a>
                </Button>
                <p className="text-xs text-muted-foreground">It only takes 30 seconds</p>
              </>
            ) : rating >= 4 ? (
              <>
                <h1 className="text-2xl font-bold text-foreground">Thank you!</h1>
                <p className="text-muted-foreground">
                  We&apos;re so glad you enjoyed your stay at {info?.propertyName || "our property"}. We hope to welcome you back!
                </p>
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold text-foreground">Thank you for your feedback</h1>
                <p className="text-muted-foreground">
                  We&apos;re sorry your stay wasn&apos;t perfect. Your feedback has been shared with our team and we&apos;ll work to improve. If you&apos;d like to discuss further, please contact us.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <CardContent className="pt-8 pb-6 space-y-6">
          {/* Property header */}
          {info?.propertyPhoto && (
            <div className="h-32 -mx-6 -mt-8 rounded-t-xl overflow-hidden">
              <img src={info.propertyPhoto} alt={info.propertyName} className="w-full h-full object-cover" />
            </div>
          )}

          <div className="text-center">
            <h1 className="text-xl font-bold text-foreground">How was your stay?</h1>
            {info && (
              <p className="text-sm text-muted-foreground mt-1">
                {info.propertyName} &middot; {info.roomName} &middot; {formatDate(info.checkIn)} - {formatDate(info.checkOut)}
              </p>
            )}
          </div>

          {/* Star rating */}
          <div className="flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setRating(s)}
                onMouseEnter={() => setHoverRating(s)}
                onMouseLeave={() => setHoverRating(0)}
                className="p-1 transition-transform hover:scale-110"
              >
                <Star
                  size={36}
                  className={cn(
                    "transition-colors",
                    s <= (hoverRating || rating)
                      ? "text-amber-400 fill-amber-400"
                      : "text-border"
                  )}
                />
              </button>
            ))}
          </div>

          {rating > 0 && (
            <p className="text-center text-sm text-muted-foreground">
              {rating === 5 && "Excellent! We're thrilled!"}
              {rating === 4 && "Great! Glad you enjoyed it."}
              {rating === 3 && "Thanks for your honest feedback."}
              {rating === 2 && "We're sorry. What could we improve?"}
              {rating === 1 && "We apologize. Please tell us what went wrong."}
            </p>
          )}

          {/* Comment */}
          <Textarea
            placeholder="Tell us about your stay (optional)"
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />

          {/* Submit */}
          <Button
            onClick={handleSubmit}
            disabled={rating === 0 || submitting}
            className="w-full"
          >
            {submitting ? "Submitting..." : "Submit review"}
          </Button>

          <p className="text-xs text-muted-foreground text-center">
            Your feedback helps us improve and helps other travelers.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
