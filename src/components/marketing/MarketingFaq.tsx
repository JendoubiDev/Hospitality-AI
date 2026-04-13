"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface FaqItem {
  q: string;
  a: string;
}

interface MarketingFaqProps {
  title?: string;
  subtitle?: string;
  items: FaqItem[];
  dark?: boolean;
}

export function MarketingFaq({
  title = "Frequently asked questions",
  subtitle,
  items,
  dark = false,
}: MarketingFaqProps) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section className={cn(dark ? "bg-foreground text-background" : "bg-background text-foreground")}>
      <div className="mx-auto max-w-3xl px-6 py-20 lg:py-28">
        <h2 className="text-3xl lg:text-4xl font-extrabold tracking-tight mb-3">
          {title}
        </h2>
        {subtitle && (
          <p className={cn("text-base mb-12", dark ? "text-background/60" : "text-muted-foreground")}>
            {subtitle}
          </p>
        )}
        {!subtitle && <div className="mb-12" />}

        <div className={cn("divide-y", dark ? "divide-background/10" : "divide-border")}>
          {items.map((f, i) => (
            <div key={i} className="py-6">
              <button
                type="button"
                className="w-full flex items-center justify-between gap-6 text-left cursor-pointer min-h-[44px]"
                onClick={() => setOpen(open === i ? null : i)}
                aria-expanded={open === i}
              >
                <h3 className="font-semibold text-base">{f.q}</h3>
                <span className={cn("shrink-0 text-xl leading-none", dark ? "text-background/60" : "text-muted-foreground")}>
                  {open === i ? "−" : "+"}
                </span>
              </button>
              <div className={cn(
                "grid transition-all duration-300 ease-out",
                open === i ? "grid-rows-[1fr] opacity-100 mt-4" : "grid-rows-[0fr] opacity-0"
              )}>
                <div className="overflow-hidden">
                  <p className={cn("text-sm leading-relaxed", dark ? "text-background/60" : "text-muted-foreground")}>{f.a}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
