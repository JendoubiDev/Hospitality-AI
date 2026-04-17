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
  Globe,
  Copy,
  Check,
  ChevronDown,
  RefreshCw,
  BookOpen,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import ListingGuide from "@/components/manager/ListingGuide";
import {
  PLATFORM_RULES,
  type Platform,
  type ListingContent,
} from "@/lib/listing/templates";

type ViewState = "start" | "generating" | "preview" | "guide";

/* ─── COPY BUTTON ─── */
function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    toast.success(`${label} copied`);
    setTimeout(() => setCopied(false), 2000);
  };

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
            <div className="px-4 pb-3">
              <div className="bg-muted/50 rounded-lg p-3 text-sm whitespace-pre-wrap">
                {section.content}
              </div>
              <div className="mt-2 flex justify-end">
                <CopyField label="" value={section.content} />
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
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

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">{t("visibility.title" as TranslationKey)}</h1>
        <p className="text-muted-foreground mt-1">{t("visibility.subtitle" as TranslationKey)}</p>
      </div>

      {/* ─── START VIEW ─── */}
      {view === "start" && (
        <div className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Intro card */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                  <Globe size={20} className="text-primary" />
                </div>
                <div>
                  <h2 className="text-base font-bold">{t("visibility.intro.title" as TranslationKey)}</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t("visibility.intro.desc" as TranslationKey)}
                  </p>
                </div>
              </div>
              <Separator />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-lg bg-muted/30">
                  <p className="text-2xl font-bold text-primary">1</p>
                  <p className="text-xs text-muted-foreground mt-1">{t("visibility.intro.step1" as TranslationKey)}</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/30">
                  <p className="text-2xl font-bold text-primary">2</p>
                  <p className="text-xs text-muted-foreground mt-1">{t("visibility.intro.step2" as TranslationKey)}</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/30">
                  <p className="text-2xl font-bold text-primary">3</p>
                  <p className="text-xs text-muted-foreground mt-1">{t("visibility.intro.step3" as TranslationKey)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Platform selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(["booking", "airbnb"] as Platform[]).map((p) => {
              const rules = PLATFORM_RULES[p];
              return (
                <Card key={p} className="hover:border-primary/50 transition-colors cursor-pointer" onClick={() => generate(p)}>
                  <CardContent className="p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-base">{rules.label}</h3>
                      <Badge variant="secondary">{t("visibility.platforms.recommended" as TranslationKey)}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {t(`visibility.platforms.${p}.desc` as TranslationKey)}
                    </p>
                    <Button className="w-full gap-2" variant="outline">
                      <Sparkles size={16} />
                      {t("visibility.generate" as TranslationKey)}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── GENERATING VIEW ─── */}
      {view === "generating" && (
        <Card>
          <CardContent className="p-8 space-y-6">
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
            <div className="space-y-3">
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
        <div className="space-y-6">
          {/* Platform tabs */}
          <Tabs defaultValue="content">
            <div className="flex items-center justify-between mb-4">
              <TabsList>
                <TabsTrigger value="content">
                  <BookOpen size={14} className="mr-1.5" />
                  {t("visibility.preview.content" as TranslationKey)}
                </TabsTrigger>
                <TabsTrigger value="guide">
                  {t("visibility.preview.guide" as TranslationKey)}
                </TabsTrigger>
              </TabsList>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => generate(platform)} className="gap-1.5">
                  <RefreshCw size={14} />
                  {t("visibility.regenerate" as TranslationKey)}
                </Button>
              </div>
            </div>

            <TabsContent value="content" className="space-y-6">
              <Card>
                <CardContent className="p-6 space-y-5">
                  <div className="flex items-center gap-2">
                    <Badge>{PLATFORM_RULES[platform].label}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {t("visibility.preview.ready" as TranslationKey)}
                    </span>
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

              {/* CTA to guide */}
              <Button className="w-full gap-2" onClick={() => setView("guide")}>
                {t("visibility.showGuide" as TranslationKey)}
              </Button>
            </TabsContent>

            <TabsContent value="guide">
              <ListingGuide platform={platform} listing={listing} />
            </TabsContent>
          </Tabs>

          {/* Back */}
          <Button variant="ghost" onClick={() => setView("start")} className="w-full">
            {t("visibility.generateOther" as TranslationKey)}
          </Button>
        </div>
      )}
    </div>
  );
}
