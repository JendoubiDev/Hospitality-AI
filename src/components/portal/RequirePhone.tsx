"use client";

import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Smartphone, Copy, Check } from "lucide-react";

/**
 * "Likely a computer" heuristic: wide viewport AND a fine pointer
 * (mouse/trackpad). Touch laptops report pointer:fine for the trackpad,
 * which is fine — they have a keyboard and the phone is still the better
 * camera surface. Pure + injectable for unit testing.
 */
export function isLikelyDesktop(
  matchMedia: (q: string) => { matches: boolean },
): boolean {
  const wide = matchMedia("(min-width: 768px)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  return wide && finePointer;
}

interface RequirePhoneProps {
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  children: React.ReactNode;
}

/**
 * Wraps a check-in / guest-doc wizard with a mandatory desktop-to-phone gate.
 * On a laptop/desktop (wide viewport + fine pointer) we render a full-screen QR
 * screen instead of the wizard — the guest CANNOT proceed on desktop. The
 * camera + selfie + Didit liveness flows are hostile on desktop webcams
 * and produced too many "review" verdicts during pilot.
 *
 * On phones / touch tablets we render `children` (the wizard) unchanged.
 *
 * The QR encodes the current URL (already carries ?token=...&source=...), so
 * scanning lands the guest on the exact same authenticated wizard on mobile.
 * Route-agnostic: used by both /stay/[bookingId]/check-in and
 * /guest-doc/[token].
 */
export function RequirePhone({ tt, children }: RequirePhoneProps) {
  const [ready, setReady] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raf = requestAnimationFrame(() => {
      setUrl(window.location.href);
      setIsDesktop(isLikelyDesktop((q) => window.matchMedia(q)));
      setReady(true);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  // Pre-detection flash — render a tiny spinner instead of the wizard so
  // a guest on desktop doesn't see the camera/selfie UI for a frame.
  if (!ready) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (!isDesktop) return <>{children}</>;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked — user can still scan the QR.
    }
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center gap-5 py-8 px-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Smartphone size={24} />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold text-foreground">
              {tt("wizard.phone.required.title")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {tt("wizard.phone.required.body")}
            </p>
          </div>

          {url && (
            <div className="rounded-xl bg-white p-4 shadow-sm">
              <QRCodeSVG value={url} size={220} level="M" marginSize={0} />
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            {tt("wizard.phone.qrBody")}
          </p>

          <Button variant="outline" className="w-full gap-2" onClick={() => void copyLink()}>
            {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
            {copied ? tt("wizard.phone.copied") : tt("wizard.phone.copyLink")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
