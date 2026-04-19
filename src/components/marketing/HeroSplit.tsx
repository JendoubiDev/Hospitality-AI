"use client";

import { Button } from "@/components/ui/button";
import { FadeIn } from "./FadeIn";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

interface HeroSplitProps {
  title: string;
  subtitle: string;
  cta: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  image: { src: string; alt: string };
}

export function HeroSplit({ title, subtitle, cta, secondaryCta, image }: HeroSplitProps) {
  return (
    <section className="mx-auto max-w-6xl px-6 pt-20 pb-16 lg:pt-28 lg:pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
        <FadeIn>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
            {title}
          </h1>
          <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-lg">
            <span>{subtitle}</span>
          </p>
          <div className="mt-10 flex items-center gap-4">
            <Button size="lg" asChild>
              <Link href={cta.href}>{cta.label}</Link>
            </Button>
            {secondaryCta && (
              <Button variant="ghost" size="lg" asChild>
                <Link href={secondaryCta.href}>
                  {secondaryCta.label} <ArrowRight size={16} />
                </Link>
              </Button>
            )}
          </div>
        </FadeIn>

        <FadeIn delay={200}>
          <div className="rounded-2xl overflow-hidden">
            <Image
              src={image.src}
              alt={image.alt}
              width={600}
              height={420}
              priority
              className="w-full h-[320px] lg:h-[420px] object-cover"
            />
          </div>
        </FadeIn>
      </div>
    </section>
  );
}
