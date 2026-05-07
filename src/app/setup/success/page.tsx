"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Check, Link as LinkIcon, Copy, Code, ExternalLink, LayoutDashboard, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

function SuccessContent() {
  const params = useSearchParams();
  const { t } = useI18n();
  const propertyId = params.get("propertyId");
  const [propertyName, setPropertyName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [copied, setCopied] = useState<"hostLink" | "link" | "embed" | null>(null);
  // Multi-property: when the host already owns 2+ properties at submit
  // time, the canonical link is bedly.io/h/<handle> (host hub) — surface
  // it as the primary CTA and demote the per-property link to a secondary
  // section. Single-property hosts see the existing per-property layout.
  const [hostHandle, setHostHandle] = useState<string | null>(null);
  const [propertyCount, setPropertyCount] = useState<number>(1);

  useEffect(() => {
    const origin = window.location.origin;
    let stored: string | null = null;
    try {
      stored = sessionStorage.getItem("setupSuccessName");
    } catch {}
    requestAnimationFrame(() => {
      setBaseUrl(origin);
      if (stored) setPropertyName(stored);
    });
    // Parallel fetch of host handle + property list. Both endpoints are
    // best-effort: a network failure here just falls back to the legacy
    // single-property UX, which still works.
    (async () => {
      try {
        const [hostRes, propsRes] = await Promise.all([
          fetch("/api/host/me"),
          fetch("/api/properties"),
        ]);
        if (hostRes.ok) {
          const me = await hostRes.json();
          if (me?.handle) setHostHandle(me.handle);
        }
        if (propsRes.ok) {
          const props = await propsRes.json();
          if (Array.isArray(props)) setPropertyCount(props.length);
        }
      } catch {
        // silent — single-property layout is the safe fallback
      }
    })();
  }, []);

  const bookingLink = propertyId ? `${baseUrl}/book/${propertyId}` : "";
  const hostLink = hostHandle ? `${baseUrl}/h/${hostHandle}` : "";
  const embedSnippet = propertyId
    ? `<iframe src="${baseUrl}/book/${propertyId}" width="100%" height="700" frameborder="0" style="border-radius:16px;max-width:420px;"></iframe>`
    : "";
  const isMultiProperty = propertyCount >= 2 && Boolean(hostLink);

  const handleCopy = (text: string, type: "hostLink" | "link" | "embed") => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-b from-background to-muted/30 overflow-hidden relative">
      {/* Confetti burst */}
      <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
        {Array.from({ length: 24 }).map((_, i) => {
          const angle = (i / 24) * Math.PI * 2;
          const dx = Math.cos(angle) * 220;
          const dy = Math.sin(angle) * 220;
          const colors = ["#ED2F2E", "#10B981", "#3B82F6", "#F59E0B", "#8B5CF6"];
          const color = colors[i % colors.length];
          return (
            <span
              key={i}
              className="absolute h-2 w-2 rounded-full confetti-dot"
              style={{
                background: color,
                ["--dx" as string]: `${dx}px`,
                ["--dy" as string]: `${dy}px`,
                animationDelay: `${(i % 6) * 40}ms`,
              }}
            />
          );
        })}
      </div>

      <div className="relative z-10 w-full max-w-[560px] space-y-6">
        {/* Celebration header */}
        <div className="text-center">
          {/* DS note: bg-success in our tokens is a pastel mint (95% lightness) — pairing with text-white made the check almost invisible. Inverting to bg-success-foreground gives the saturated celebration green this celebration moment wants. */}
          <div className="success-check mx-auto mb-5 h-24 w-24 rounded-full bg-success-foreground flex items-center justify-center shadow-lg shadow-green-500/30">
            <Check size={48} className="text-white" strokeWidth={3} />
          </div>
          <h1 className="success-title text-4xl font-bold text-foreground">{t("setup.success.title")}</h1>
          <p className="success-subtitle text-muted-foreground mt-2 text-base">
            {propertyName
              ? t("setup.success.subtitleNamed").replace("{name}", propertyName)
              : t("setup.success.subtitleGeneric")}
          </p>
        </div>

        {/* Host link card — primary CTA when the user owns 2+ properties */}
        {isMultiProperty && (
          <Card className="success-card border-primary/30">
            <CardContent className="p-4 space-y-4">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Sparkles size={14} className="text-primary" /> {t("host.settings.hostLink")}
              </div>
              <p className="text-sm text-muted-foreground">
                {t("host.settings.hostLinkHint")}
              </p>
              <div className="flex gap-2">
                <Input value={hostLink} readOnly className="text-xs font-mono" />
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => handleCopy(hostLink, "hostLink")}
                  aria-label={t("host.settings.copy")}
                >
                  {copied === "hostLink" ? <Check size={16} /> : <Copy size={16} />}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Per-property link card (booking widget for the just-created property) */}
        <Card className="success-card">
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <LinkIcon size={14} className="text-primary" />
              {isMultiProperty
                ? t("setup.success.thisPropertyLink")
                : t("setup.success.bookingLink")}
            </div>
            <p className="text-sm text-muted-foreground">
              {isMultiProperty
                ? t("setup.success.thisPropertyLinkHint")
                : t("setup.success.bookingLinkHint")}
            </p>
            <div className="flex gap-2">
              <Input value={bookingLink} readOnly className="text-xs font-mono" />
              <Button
                size="icon"
                variant="outline"
                onClick={() => handleCopy(bookingLink, "link")}
                aria-label={t("setup.success.copyLink")}
              >
                {copied === "link" ? <Check size={16} /> : <Copy size={16} />}
              </Button>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Code size={14} className="text-primary" /> {t("setup.success.embed")}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleCopy(embedSnippet, "embed")}
                className="h-7 text-xs"
              >
                {copied === "embed" ? (
                  <><Check size={14} /> {t("setup.success.copied")}</>
                ) : (
                  <><Copy size={14} /> {t("setup.success.copy")}</>
                )}
              </Button>
            </div>
            <pre className="text-xs font-mono bg-muted/50 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all text-muted-foreground">
              {embedSnippet}
            </pre>
          </CardContent>
        </Card>

        {/* CTAs */}
        <div className="success-ctas flex gap-3">
          <Button asChild className="flex-1">
            <Link href="/manager/home">
              <LayoutDashboard size={16} /> {t("setup.success.openDashboard")}
            </Link>
          </Button>
          <Button variant="outline" asChild className="flex-1">
            <a href={bookingLink} target="_blank" rel="noreferrer noopener">
              <ExternalLink size={16} /> {t("setup.success.testWidget")}
            </a>
          </Button>
        </div>
      </div>

      <style jsx global>{`
        @keyframes successPop {
          0% { transform: scale(0.3); opacity: 0; }
          60% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes successFadeUp {
          0% { transform: translateY(20px); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }
        @keyframes confettiBurst {
          0% { transform: translate(0, 0) scale(0); opacity: 1; }
          20% { transform: translate(0, 0) scale(1); }
          100% {
            transform: translate(var(--dx), var(--dy)) scale(0);
            opacity: 0;
          }
        }
        .success-check {
          animation: successPop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }
        .success-title {
          animation: successFadeUp 480ms ease-out 180ms both;
        }
        .success-subtitle {
          animation: successFadeUp 480ms ease-out 260ms both;
        }
        .success-card {
          animation: successFadeUp 480ms ease-out 360ms both;
        }
        .success-ctas {
          animation: successFadeUp 480ms ease-out 460ms both;
        }
        .confetti-dot {
          animation: confettiBurst 1200ms ease-out both;
        }
      `}</style>
    </div>
  );
}

export default function SetupSuccessPage() {
  return (
    <Suspense>
      <SuccessContent />
    </Suspense>
  );
}
