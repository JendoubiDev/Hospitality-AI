import * as React from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"

/**
 * Hero section for feature/marketing pages.
 *
 * Two-column layout: text content left, image right.
 * Includes badge, title, subtitle, and CTA button slot.
 *
 * @example
 * <FeatureHero
 *   badge="Guest CRM"
 *   title="Know your guests."
 *   subtitle="Every booking in one place."
 *   image="/hero.jpg"
 *   imageAlt="Guest CRM dashboard"
 * >
 *   <Button size="lg">Start free</Button>
 * </FeatureHero>
 */

interface FeatureHeroProps {
  badge: string
  title: string
  subtitle: string
  image?: string
  imageAlt?: string
  /** Custom visual element (overrides image). Use for mockups, illustrations, etc. */
  visual?: React.ReactNode
  children?: React.ReactNode
  className?: string
}

function FeatureHero({
  badge,
  title,
  subtitle,
  image,
  imageAlt,
  visual,
  children,
  className,
}: FeatureHeroProps) {
  return (
    <section className={cn("mx-auto max-w-6xl px-6 pt-20 pb-16 lg:pt-28 lg:pb-20", className)}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
        <div>
          {badge && <p className="text-sm font-semibold text-primary mb-3">{badge}</p>}
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
            {title}
          </h1>
          <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-lg">
            {subtitle}
          </p>
          {children && <div className="mt-10 flex flex-col sm:flex-row gap-4">{children}</div>}
        </div>

        {visual ? (
          <div className="flex justify-center">{visual}</div>
        ) : image ? (
          <div className="relative w-full h-[300px] sm:h-[400px] lg:h-[500px] rounded-xl shadow-xl ring-1 ring-border overflow-hidden">
            <Image
              src={image}
              alt={imageAlt || ""}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
              priority
            />
          </div>
        ) : null}
      </div>
    </section>
  )
}

export { FeatureHero }
export type { FeatureHeroProps }
