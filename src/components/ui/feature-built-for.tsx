import * as React from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"

/**
 * "Built for" section for marketing pages.
 *
 * Two-column layout: list of use cases with inline icons left, image right.
 * Background is muted/50 for visual contrast with adjacent sections.
 *
 * @example
 * <FeatureBuiltFor
 *   badge="Built for hosts"
 *   title="Your guests deserve to be remembered"
 *   subtitle="Whether you run a 2-room B&B or a 10-room hotel."
 *   image="/built-for.jpg"
 *   imageAlt="Host using Bedly"
 *   items={[
 *     { icon: <BedDouble size={18} />, title: "B&Bs.", desc: "Recognize loyal guests." },
 *   ]}
 * />
 */

interface FeatureBuiltForItem {
  icon: React.ReactNode
  title: string
  desc: string
}

interface FeatureBuiltForProps {
  badge: string
  title: string
  subtitle: string
  image: string
  imageAlt: string
  items: FeatureBuiltForItem[]
  className?: string
}

function FeatureBuiltFor({
  badge,
  title,
  subtitle,
  image,
  imageAlt,
  items,
  className,
}: FeatureBuiltForProps) {
  return (
    <section className={cn("bg-muted/50", className)}>
      <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <div>
            <p className="text-sm font-semibold text-primary mb-3">{badge}</p>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
              {title}
            </h2>
            <p className="mt-6 text-base text-muted-foreground leading-relaxed">
              {subtitle}
            </p>

            <div className="mt-10 space-y-6">
              {items.map((item) => (
                <div key={item.title} className="relative pl-9">
                  <span className="absolute top-1 left-0 text-primary" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="font-semibold text-foreground">{item.title}</span>{" "}
                  <span className="text-muted-foreground">{item.desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative w-full h-[300px] sm:h-[400px] lg:h-[500px] rounded-xl shadow-xl ring-1 ring-border overflow-hidden">
            <Image
              src={image}
              alt={imageAlt}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  )
}

export { FeatureBuiltFor }
export type { FeatureBuiltForProps, FeatureBuiltForItem }
