"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Check, Copy, ExternalLink, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import {
  PLATFORM_RULES,
  BOOKING_GUIDE_STEPS,
  AIRBNB_GUIDE_STEPS,
  type Platform,
  type ListingContent,
  type GuideStep,
} from "@/lib/listing/templates";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success(`${label} copied`);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button variant="outline" size="sm" onClick={copy} className="gap-1.5">
      {copied ? <Check size={14} /> : <Copy size={14} />}
      {copied ? "Copied" : `Copy ${label}`}
    </Button>
  );
}

function StepCard({
  step,
  listing,
  t,
  completedSteps,
  onToggle,
}: {
  step: GuideStep;
  listing: ListingContent;
  t: (key: TranslationKey) => string;
  completedSteps: Set<number>;
  onToggle: (step: number) => void;
}) {
  const done = completedSteps.has(step.step);
  const copyValue = step.copyField ? getCopyValue(listing, step.copyField) : null;

  return (
    <div
      className={cn(
        "flex gap-4 p-4 rounded-xl border transition-colors",
        done ? "bg-muted/30 border-muted" : "bg-card border-border"
      )}
    >
      <button
        type="button"
        onClick={() => onToggle(step.step)}
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors",
          done
            ? "bg-primary text-primary-foreground"
            : "border-2 border-muted-foreground/30 text-muted-foreground"
        )}
      >
        {done ? <Check size={14} /> : step.step}
      </button>
      <div className="flex-1 min-w-0 space-y-2">
        <p className={cn("text-sm font-medium", done && "line-through text-muted-foreground")}>
          {t(step.titleKey as TranslationKey)}
        </p>
        <p className="text-sm text-muted-foreground">
          {t(step.descriptionKey as TranslationKey)}
        </p>
        {copyValue && (
          <div className="mt-2 space-y-2">
            <pre className="text-xs bg-muted/50 rounded-lg p-3 whitespace-pre-wrap break-words max-h-32 overflow-y-auto">
              {copyValue}
            </pre>
            <CopyButton text={copyValue} label={step.copyField!} />
          </div>
        )}
      </div>
    </div>
  );
}

function getCopyValue(listing: ListingContent, field: string): string {
  switch (field) {
    case "title": return listing.title;
    case "description": return listing.description;
    case "houseRules": return listing.houseRules;
    case "checkInInstructions": return listing.checkInInstructions;
    default: return "";
  }
}

export default function ListingGuide({
  platform,
  listing,
}: {
  platform: Platform;
  listing: ListingContent;
}) {
  const { t } = useI18n();
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const rules = PLATFORM_RULES[platform];
  const steps = platform === "booking" ? BOOKING_GUIDE_STEPS : AIRBNB_GUIDE_STEPS;

  const toggleStep = (step: number) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(step)) next.delete(step);
      else next.add(step);
      return next;
    });
  };

  const progress = Math.round((completedSteps.size / steps.length) * 100);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold">{t("visibility.guide.title" as TranslationKey)}</h3>
          <p className="text-sm text-muted-foreground mt-1">
            {steps.length} {t("visibility.guide.steps" as TranslationKey)}
          </p>
        </div>
        <Badge variant={progress === 100 ? "default" : "secondary"}>
          {progress}%
        </Badge>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Steps */}
      <div className="space-y-3">
        {steps.map((step) => (
          <StepCard
            key={step.step}
            step={step}
            listing={listing}
            t={t}
            completedSteps={completedSteps}
            onToggle={toggleStep}
          />
        ))}
      </div>

      {/* Final: iCal sync reminder */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-start gap-3">
        <ChevronRight size={18} className="text-primary shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium">{t("visibility.guide.ical.title" as TranslationKey)}</p>
          <p className="text-sm text-muted-foreground mt-1">{rules.icalNote}</p>
        </div>
      </div>

      {/* Open platform link */}
      <Button variant="outline" className="w-full gap-2" asChild>
        <a href={rules.signupUrl} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={16} />
          {t("visibility.guide.openPlatform" as TranslationKey)} {rules.label}
        </a>
      </Button>
    </div>
  );
}
