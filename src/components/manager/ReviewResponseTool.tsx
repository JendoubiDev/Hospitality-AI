"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Star, Copy, Check, RefreshCw, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

export function ReviewResponseTool() {
  const { t } = useI18n();
  const [reviewText, setReviewText] = useState("");
  const [rating, setRating] = useState(5);
  const [tone, setTone] = useState<"professional" | "friendly" | "apologetic">("friendly");
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const generate = async () => {
    if (!reviewText.trim()) return;
    setLoading(true);
    setResponse("");
    try {
      const res = await fetch("/api/review-response", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewText, rating, tone }),
      });
      const data = await res.json();
      if (data.response) {
        setResponse(data.response);
      } else {
        toast.error(data.error || "Failed to generate");
      }
    } catch {
      toast.error("Failed to generate response");
    }
    setLoading(false);
  };

  const copyResponse = () => {
    navigator.clipboard.writeText(response);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Copied to clipboard");
  };

  return (
    <Card>
      <CardContent className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="text-primary" />
          <h3 className="font-semibold text-foreground">{t("reviewTool.title")}</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("reviewTool.desc")}
        </p>

        {/* Review input */}
        <div className="space-y-2">
          <Label>{t("reviewTool.guestReview")}</Label>
          <Textarea
            placeholder={t("reviewTool.pasteReview")}
            rows={4}
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
          />
        </div>

        {/* Rating + Tone */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>{t("reviewTool.rating")}</Label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRating(s)}
                  className="p-1 transition-colors"
                >
                  <Star
                    size={20}
                    className={cn(
                      s <= rating ? "text-amber-400 fill-amber-400" : "text-border"
                    )}
                  />
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t("reviewTool.tone")}</Label>
            <Select value={tone} onValueChange={(v) => setTone(v as typeof tone)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="friendly">{t("reviewTool.friendly")}</SelectItem>
                <SelectItem value="professional">{t("reviewTool.professional")}</SelectItem>
                <SelectItem value="apologetic">{t("reviewTool.apologetic")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Generate button */}
        <Button
          onClick={generate}
          disabled={!reviewText.trim() || loading}
          className="w-full"
        >
          {loading ? <><Spinner className="h-4 w-4 mr-2" /> {t("reviewTool.generating")}</> : <><Sparkles size={14} className="mr-2" /> {t("reviewTool.generate")}</>}
        </Button>

        {/* Response output */}
        {response && (
          <div className="space-y-3">
            <div className="rounded-xl bg-muted/50 border border-border p-4">
              <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{response}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={copyResponse}>
                {copied ? <><Check size={14} className="mr-1 text-green-500" /> {t("channelSync.copied")}</> : <><Copy size={14} className="mr-1" /> {t("reviewTool.copyToClipboard")}</>}
              </Button>
              <Button variant="ghost" size="sm" onClick={generate} disabled={loading}>
                <RefreshCw size={14} className="mr-1" /> {t("reviewTool.regenerate")}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground text-center">
              {t("reviewTool.pasteHint")}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
