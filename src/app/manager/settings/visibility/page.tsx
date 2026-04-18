"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Sparkles,
  Copy,
  Check,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  BookOpen,
  ArrowLeft,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import ListingGuide from "@/components/manager/ListingGuide";
import { FeatureGate } from "@/components/manager/FeatureGate";
import {
  PLATFORM_RULES,
  type Platform,
  type ListingContent,
} from "@/lib/listing/templates";

type ViewState = "start" | "generating" | "preview";

/* ─── COPY BUTTON ─── */
function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    toast.success(`${label} copied`);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!label) {
    return (
      <Button variant="ghost" size="sm" onClick={copy} className="gap-1.5 h-7 text-xs">
        {copied ? <Check size={12} /> : <Copy size={12} />}
        {copied ? "Copied" : "Copy"}
      </Button>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <Button variant="ghost" size="sm" onClick={copy} className="gap-1.5 h-7 text-xs">
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <div className="bg-muted/50 rounded-lg p-3 text-sm text-foreground whitespace-pre-wrap break-words">
        {value}
      </div>
    </div>
  );
}

/* ─── SECTION PREVIEW ─── */
function SectionPreview({ sections }: { sections: { label: string; content: string }[] }) {
  const [expanded, setExpanded] = useState<number | null>(0);

  return (
    <div className="space-y-2">
      {sections.map((section, i) => (
        <div key={i} className="border rounded-lg overflow-hidden">
          <button
            type="button"
            onClick={() => setExpanded(expanded === i ? null : i)}
            className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium hover:bg-muted/30 transition-colors text-left"
          >
            {section.label}
            <ChevronDown
              size={16}
              className={cn("text-muted-foreground transition-transform", expanded === i && "rotate-180")}
            />
          </button>
          {expanded === i && (
            <div className="px-4 pb-3 space-y-2">
              <div className="bg-muted/50 rounded-lg p-3 text-sm whitespace-pre-wrap">
                {section.content}
              </div>
              <div className="flex justify-end">
                <CopyField label="" value={section.content} />
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ─── STEP INDICATOR ─── */
function StepIndicator({ steps, t }: { steps: { labelKey: string }[]; t: (k: TranslationKey) => string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-2">
      {steps.map((step, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {i + 1}
            </span>
            <span className="text-sm text-muted-foreground">{t(step.labelKey as TranslationKey)}</span>
          </div>
          {i < steps.length - 1 && (
            <ChevronRight size={14} className="text-muted-foreground/40" />
          )}
        </div>
      ))}
    </div>
  );
}

/* ─── PLATFORM CARD ─── */
function PlatformCard({
  platform,
  popular,
  t,
  onGenerate,
}: {
  platform: Platform;
  popular?: boolean;
  t: (k: TranslationKey) => string;
  onGenerate: () => void;
}) {
  const rules = PLATFORM_RULES[platform];

  return (
    <Card className={cn("transition-colors", popular && "border-primary")}>
      <CardContent className="p-5 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted">
            <span className="text-lg font-bold">
              {platform === "booking" ? "B" : "A"}
            </span>
          </div>
          <div className="flex-1 min-w-0 flex items-center gap-2">
            <h3 className="font-bold text-base">{rules.label}</h3>
            {popular && (
              <Badge variant="secondary" className="text-[11px]">
                {t("visibility.platforms.popular" as TranslationKey)}
              </Badge>
            )}
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {t(`visibility.platforms.${platform}.desc` as TranslationKey)}
        </p>
        <Button className="w-full gap-2" variant={popular ? "default" : "outline"} onClick={onGenerate}>
          <Sparkles size={16} />
          {t("visibility.generate" as TranslationKey)}
        </Button>
      </CardContent>
    </Card>
  );
}

/* ─── MAIN PAGE ─── */
export default function VisibilityPage() {
  const { t } = useI18n();
  const [view, setView] = useState<ViewState>("start");
  const [platform, setPlatform] = useState<Platform>("booking");
  const [listing, setListing] = useState<ListingContent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generate = async (p: Platform) => {
    setPlatform(p);
    setView("generating");
    setError(null);

    try {
      const res = await fetch("/api/listing-generator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform: p }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Generation failed");
      }
      const data = await res.json();
      setListing(data);
      setView("preview");
      toast.success(t("visibility.generated" as TranslationKey));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
      setView("start");
      toast.error(t("visibility.error" as TranslationKey));
    }
  };

  const STEPS = [
    { labelKey: "visibility.intro.step1" },
    { labelKey: "visibility.intro.step2" },
    { labelKey: "visibility.intro.step3" },
  ];

  return (
    <div className="space-y-8">
      {/* ─── START VIEW ─── */}
      {view === "start" && (
        <>
          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold">{t("visibility.title" as TranslationKey)}</h1>
            <p className="text-muted-foreground mt-1">{t("visibility.subtitle" as TranslationKey)}</p>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* How it works */}
          <Card>
            <CardContent className="p-5">
              <h2 className="text-sm font-semibold text-foreground mb-4">
                {t("visibility.intro.title" as TranslationKey)}
              </h2>
              <StepIndicator steps={STEPS} t={t} />
              <p className="text-sm text-muted-foreground text-center mt-3">
                {t("visibility.intro.desc" as TranslationKey)}
              </p>
            </CardContent>
          </Card>

          {/* Platform selection — Pro+ only */}
          <FeatureGate feature="ai_listing">
            <div>
              <h2 className="text-sm font-semibold text-foreground mb-3">
                {t("visibility.choosePlatform" as TranslationKey)}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <PlatformCard platform="booking" popular t={t} onGenerate={() => generate("booking")} />
                <PlatformCard platform="airbnb" t={t} onGenerate={() => generate("airbnb")} />
              </div>
            </div>
          </FeatureGate>
        </>
      )}

      {/* ─── GENERATING VIEW ─── */}
      {view === "generating" && (
        <Card>
          <CardContent className="p-5 space-y-6">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center animate-pulse">
                <Sparkles size={24} className="text-primary" />
              </div>
              <div>
                <h2 className="text-lg font-bold">{t("visibility.generating.title" as TranslationKey)}</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {t("visibility.generating.desc" as TranslationKey)}
                </p>
              </div>
            </div>
            <div className="space-y-3 max-w-md mx-auto">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* ─── PREVIEW VIEW ─── */}
      {view === "preview" && listing && (
        <>
          {/* Back + header */}
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setView("start")} className="gap-1.5 -ml-2">
              <ArrowLeft size={16} />
              {t("common.back" as TranslationKey)}
            </Button>
            <Separator orientation="vertical" className="h-5" />
            <Badge>{PLATFORM_RULES[platform].label}</Badge>
          </div>

          <Tabs defaultValue="content">
            <TabsList className="mb-6">
              <TabsTrigger value="content">
                <BookOpen size={14} className="mr-1.5" />
                {t("visibility.preview.content" as TranslationKey)}
              </TabsTrigger>
              <TabsTrigger value="guide">
                {t("visibility.preview.guide" as TranslationKey)}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="content" className="space-y-6">
              <Card>
                <CardContent className="p-5 space-y-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      {t("visibility.preview.ready" as TranslationKey)}
                    </p>
                    <Button variant="ghost" size="sm" onClick={() => generate(platform)} className="gap-1.5 h-7 text-xs">
                      <RefreshCw size={12} />
                      {t("visibility.regenerate" as TranslationKey)}
                    </Button>
                  </div>

                  <CopyField label={t("visibility.fields.title" as TranslationKey)} value={listing.title} />
                  <Separator />
                  <CopyField label={t("visibility.fields.description" as TranslationKey)} value={listing.description} />
                  <Separator />

                  {/* Sections */}
                  <div>
                    <p className="text-sm font-medium mb-3">{t("visibility.fields.sections" as TranslationKey)}</p>
                    <SectionPreview sections={listing.sections} />
                  </div>

                  <Separator />
                  <CopyField label={t("visibility.fields.houseRules" as TranslationKey)} value={listing.houseRules} />
                  <Separator />
                  <CopyField label={t("visibility.fields.checkIn" as TranslationKey)} value={listing.checkInInstructions} />
                  <Separator />

                  {/* Amenities */}
                  <div>
                    <p className="text-sm font-medium mb-2">{t("visibility.fields.amenities" as TranslationKey)}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {listing.amenitiesMapping.map((a, i) => (
                        <Badge key={i} variant="secondary" className="text-xs">{a}</Badge>
                      ))}
                    </div>
                  </div>

                  <Separator />

                  {/* Photo order */}
                  <div>
                    <p className="text-sm font-medium mb-2">{t("visibility.fields.photoOrder" as TranslationKey)}</p>
                    <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
                      {listing.photoOrder.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ol>
                  </div>

                  <Separator />

                  {/* Pricing suggestion */}
                  <div className="rounded-lg bg-primary/5 border border-primary/20 p-4">
                    <p className="text-sm font-medium">{t("visibility.fields.pricing" as TranslationKey)}</p>
                    <p className="text-sm text-muted-foreground mt-1">{listing.pricingSuggestion}</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="guide">
              <ListingGuide platform={platform} listing={listing} />
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
