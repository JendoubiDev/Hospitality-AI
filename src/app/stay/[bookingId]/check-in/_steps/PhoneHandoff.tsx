"use client";

import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { Smartphone, Copy, Check, X } from "lucide-react";

const DISMISS_KEY_PREFIX = "bedly.checkin.phone-dismissed-";

export function dismissKey(bookingId: string): string {
  return DISMISS_KEY_PREFIX + bookingId;
}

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

interface PhoneHandoffProps {
  bookingId: string;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
}

/**
 * Desktop-only banner that lets the guest continue check-in on their phone
 * via a QR code. The camera + selfie steps are far smoother on mobile, so we
 * nudge laptop/desktop users to switch devices.
 *
 * Detection: matchMedia pointer:fine + min-width 768px → likely a computer.
 * Dismissal is persisted per booking so we don't nag on every wizard re-entry.
 *
 * The QR encodes the FULL current URL (already carries ?token=…&step=…), so
 * scanning lands the guest on the exact same authenticated wizard on mobile.
 */
export function PhoneHandoff({ bookingId, tt }: PhoneHandoffProps) {
  const [isDesktop, setIsDesktop] = useState(false);
  const [dismissed, setDismissed] = useState(true); // default hidden until checked
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Defer the state writes out of the effect body (react-hooks/set-state-in-effect).
    // These are one-shot browser-API reads that can only run client-side; the
    // wizard uses the same requestAnimationFrame pattern in page.tsx.
    const raf = requestAnimationFrame(() => {
      setUrl(window.location.href);
      setIsDesktop(isLikelyDesktop((q) => window.matchMedia(q)));
      setDismissed(localStorage.getItem(dismissKey(bookingId)) === "1");
    });
    return () => cancelAnimationFrame(raf);
  }, [bookingId]);

  if (!isDesktop || dismissed) return null;

  const dismiss = () => {
    localStorage.setItem(dismissKey(bookingId), "1");
    setDismissed(true);
  };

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
    <>
      <Alert className="flex items-center gap-3 py-3">
        <Smartphone size={18} className="shrink-0 text-primary" />
        <AlertDescription className="flex-1 text-sm">
          {tt("wizard.phone.banner")}
        </AlertDescription>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" onClick={() => setOpen(true)}>
            {tt("wizard.phone.cta")}
          </Button>
          <Button size="sm" variant="ghost" onClick={dismiss} aria-label={tt("wizard.phone.dismiss")}>
            <X size={14} />
          </Button>
        </div>
      </Alert>

      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{tt("wizard.phone.qrTitle")}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>

          <Card className="border-0 shadow-none">
            <CardContent className="flex flex-col items-center gap-4 py-2">
              <p className="text-sm text-muted-foreground text-center">
                {tt("wizard.phone.qrBody")}
              </p>

              {url && (
                <div className="rounded-xl bg-white p-4 shadow-sm">
                  <QRCodeSVG value={url} size={220} level="M" marginSize={0} />
                </div>
              )}

              <Button variant="outline" className="w-full gap-2" onClick={() => void copyLink()}>
                {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
                {copied ? tt("wizard.phone.copied") : tt("wizard.phone.copyLink")}
              </Button>
            </CardContent>
          </Card>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}
