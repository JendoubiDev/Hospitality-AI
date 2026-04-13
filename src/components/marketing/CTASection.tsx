"use client";

import { Button } from "@/components/ui/button";
import { FadeIn } from "./FadeIn";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

interface CTASectionProps {
  title: string;
  subtitle: string;
  cta: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
}

export function CTASection({ title, subtitle, cta, secondaryCta }: CTASectionProps) {
  return (
    <section>
      <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <div className="relative isolate overflow-hidden bg-foreground rounded-3xl px-5 py-14 sm:px-8 sm:py-16 lg:px-16 lg:py-24 text-center">
          {/* Gradient blob */}
          <svg
            viewBox="0 0 1024 1024"
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 -z-10 h-[64rem] w-[64rem] -translate-x-1/2 -translate-y-1/2 opacity-20"
            style={{ maskImage: "radial-gradient(closest-side, white, transparent)" }}
          >
            <circle r={512} cx={512} cy={512} fill="url(#cta-gradient)" fillOpacity="0.7" />
            <defs>
              <radialGradient id="cta-gradient">
                <stop stopColor="hsl(349, 100%, 44%)" />
                <stop offset={1} stopColor="hsl(349, 100%, 64%)" />
              </radialGradient>
            </defs>
          </svg>

          <FadeIn>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-background tracking-tight max-w-xl mx-auto">
              {title}
            </h2>
            <p className="mt-4 text-base text-background/60 leading-relaxed max-w-md mx-auto">
              {subtitle}
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4 w-full">
              <Button size="lg" className="w-full sm:w-auto" asChild>
                <Link href={cta.href}>{cta.label}</Link>
              </Button>
              {secondaryCta && (
                <Button size="lg" variant="secondary" className="w-full sm:w-auto" asChild>
                  <Link href={secondaryCta.href}>
                    {secondaryCta.label} <ArrowRight size={16} />
                  </Link>
                </Button>
              )}
            </div>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
