"use client";

import Image from "next/image";
import { FadeIn } from "./FadeIn";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface MissionSectionProps {
  eyebrow: string;
  title: string;
  paragraphs: string[];
  quote: { text: string; name: string; role: string };
  image: string;
  stats?: { label: string; value: string }[];
  background?: "default" | "muted";
}

export function MissionSection({ eyebrow, title, paragraphs, quote, image, stats, background = "default" }: MissionSectionProps) {
  return (
    <section className={cn(background === "muted" && "bg-muted/50")}>
      <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">
          {/* Left — image with quote overlay */}
          <FadeIn>
            <div className="relative rounded-2xl overflow-hidden h-[320px] sm:h-[400px] lg:h-full lg:min-h-[480px]">
              <Image
                src={image}
                alt=""
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 50vw"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-foreground/60" />
              <div className="absolute bottom-0 left-0 right-0 p-8">
                <p className="text-base text-background font-medium leading-relaxed italic mb-4">
                  &ldquo;{quote.text}&rdquo;
                </p>
                <div>
                  <span className="text-sm font-semibold text-background">{quote.name}</span>
                  <span className="text-sm text-background/60">, {quote.role}</span>
                </div>
              </div>
            </div>
          </FadeIn>

          {/* Right — mission text + stats */}
          <FadeIn delay={200}>
            <div>
              <p className="text-sm font-semibold text-primary mb-3">{eyebrow}</p>
              <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight leading-tight mb-6">
                {title}
              </h2>

              <div className="space-y-4">
                {paragraphs.map((p, i) => (
                  <p key={i} className="text-base text-muted-foreground leading-relaxed">{p}</p>
                ))}
              </div>

              {stats && stats.length > 0 && (
                <>
                  <Separator className="my-8" />
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                    {stats.map((s) => (
                      <div key={s.label}>
                        <div className="text-sm text-muted-foreground">{s.label}</div>
                        <div className="text-2xl font-extrabold text-foreground mt-1">{s.value}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
