"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Check, Link as LinkIcon, Copy, Code, ExternalLink, LayoutDashboard } from "lucide-react";

function SuccessContent() {
  const params = useSearchParams();
  const propertyId = params.get("propertyId");
  const propertyName = params.get("name") || "";
  const [baseUrl, setBaseUrl] = useState("");
  const [copied, setCopied] = useState<"link" | "embed" | null>(null);

  useEffect(() => {
    const origin = window.location.origin;
    requestAnimationFrame(() => setBaseUrl(origin));
  }, []);

  const bookingLink = propertyId ? `${baseUrl}/book/${propertyId}` : "";
  const embedSnippet = propertyId
    ? `<iframe src="${baseUrl}/book/${propertyId}" width="100%" height="700" frameborder="0" style="border-radius:16px;max-width:420px;"></iframe>`
    : "";

  const handleCopy = (text: string, type: "link" | "embed") => {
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
          <div className="success-check mx-auto mb-5 h-24 w-24 rounded-full bg-green-500 flex items-center justify-center shadow-lg shadow-green-500/30">
            <Check size={48} className="text-white" strokeWidth={3} />
          </div>
          <h1 className="success-title text-4xl font-bold text-foreground">You&apos;re live! 🎉</h1>
          <p className="success-subtitle text-muted-foreground mt-2 text-base">
            {propertyName ? `${propertyName} is ` : "Your property is "}ready to accept bookings.
          </p>
        </div>

        {/* Widget link card */}
        <Card className="success-card">
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <LinkIcon size={14} className="text-primary" /> Your booking link
            </div>
            <p className="text-sm text-muted-foreground">
              Share this link with your guests or add it to your Instagram bio, WhatsApp status, or a QR code.
            </p>
            <div className="flex gap-2">
              <Input value={bookingLink} readOnly className="text-xs font-mono" />
              <Button
                size="icon"
                variant="outline"
                onClick={() => handleCopy(bookingLink, "link")}
                aria-label="Copy link"
              >
                {copied === "link" ? <Check size={16} /> : <Copy size={16} />}
              </Button>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Code size={14} className="text-primary" /> Embed on your website
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleCopy(embedSnippet, "embed")}
                className="h-7 text-xs"
              >
                {copied === "embed" ? (
                  <><Check size={14} /> Copied</>
                ) : (
                  <><Copy size={14} /> Copy</>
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
              <LayoutDashboard size={16} /> Open dashboard
            </Link>
          </Button>
          <Button variant="outline" asChild className="flex-1">
            <a href={bookingLink} target="_blank" rel="noreferrer noopener">
              <ExternalLink size={16} /> Test widget
            </a>
          </Button>
        </div>

        <p className="text-center text-sm text-muted-foreground success-footnote">
          Prefer to chat?{" "}
          <Link href="/onboarding" className="text-primary font-medium hover:underline">
            Set up with AI assistant
          </Link>
        </p>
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
        .success-footnote {
          animation: successFadeUp 480ms ease-out 560ms both;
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
