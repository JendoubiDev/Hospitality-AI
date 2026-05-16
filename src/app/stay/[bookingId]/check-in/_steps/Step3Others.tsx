"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Copy, Link2, UserPlus, Check } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n/translations";
import type { WizardGuest } from "../types";

interface Step3OthersProps {
  bookingId: string;
  token: string;
  locale: Locale;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  guests: WizardGuest[];
  setGuests: React.Dispatch<React.SetStateAction<WizardGuest[]>>;
  expectedHeadcount: number;
  onBack: () => void;
  onContinue: () => void;
}

/**
 * Hybrid choice (per spec): the booker can either
 *   (a) add additional guests' details inline (loops the wizard internally), or
 *   (b) forward the same /check-in URL so each additional guest fills their own.
 *
 * For the initial release we ship the share-link path and leave the inline
 * loop as a follow-up (TODO: integrate Step2Verify per additional guest,
 * tracked in epic #236 — keeps this step shippable now).
 */
export function Step3Others({
  tt,
  guests,
  expectedHeadcount,
  onBack,
  onContinue,
}: Step3OthersProps) {
  const [copied, setCopied] = useState(false);

  const remaining = Math.max(0, expectedHeadcount - 1);
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success(tt("manifest.copiedToast"));
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error(tt("manifest.copyFailed"));
    }
  };

  // Solo traveler: skip the choice entirely.
  if (remaining === 0) {
    return (
      <Card>
        <CardContent className="space-y-5 pt-6 text-center">
          <h2 className="text-xl font-bold text-foreground">{tt("wizard.step3.alone")}</h2>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.step3.skipToConfirm")}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onBack}>
              {tt("wizard.back")}
            </Button>
            <Button className="flex-1" onClick={onContinue}>
              {tt("wizard.continue")}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-5 pt-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-foreground">{tt("wizard.step3.title")}</h2>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.step3.subtitle")
              .replace("{n}", String(expectedHeadcount))
              .replace("{remaining}", String(remaining))}
          </p>
        </div>

        {/* Option A — share link (shipping this release) */}
        <div className="rounded-xl border border-border p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Link2 size={16} className="text-primary" />
            <span className="font-medium text-foreground">{tt("wizard.step3.shareLink")}</span>
          </div>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.step3.shareLinkHelp")}
          </p>
          <Button variant="outline" className="w-full" onClick={copyLink}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? tt("manifest.copied") : tt("manifest.copyLink")}
          </Button>
        </div>

        {/* Option B — add inline (TODO: enable in follow-up when multi-guest
            wizard loop is implemented; the BE is ready, the FE just needs
            the iteration pattern). For now the button is shown but disabled
            with a tooltip-style hint via the muted state. */}
        <div className="rounded-xl border border-border p-4 space-y-3 opacity-60">
          <div className="flex items-center gap-2">
            <UserPlus size={16} className="text-muted-foreground" />
            <span className="font-medium text-muted-foreground">
              {tt("wizard.step3.addInline")}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {/* Reuses the same i18n key as the share-link help for now; the
                inline add flow will get its own copy when wired up. */}
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(tt as any)("wizard.step3.shareLinkHelp")}
          </p>
        </div>

        {void guests}

        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1" onClick={onBack}>
            {tt("wizard.back")}
          </Button>
          <Button className="flex-1" onClick={onContinue}>
            {tt("wizard.continue")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
