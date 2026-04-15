import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Two-column section: text on one side, visual on the other.
 * Use `reversed` to flip the layout (visual left, text right).
 *
 * @example
 * <FeatureSplit
 *   badge="How it works"
 *   title="Ask in your language"
 *   description="Type naturally. The assistant understands context."
 *   bullets={["Bookings & guests", "Stats & revenue", "Tasks & reviews"]}
 *   visual={<img src="/screenshot.png" alt="Screenshot" />}
 * />
 */

interface FeatureSplitProps {
  badge?: string
  title: string
  description: string
  bullets?: string[]
  visual: React.ReactNode
  reversed?: boolean
  className?: string
  children?: React.ReactNode
}

export function FeatureSplit({
  badge,
  title,
  description,
  bullets,
  visual,
  reversed = false,
  className,
  children,
}: FeatureSplitProps) {
  return (
    <section className={cn("py-16 lg:py-24", className)}>
      <div className="mx-auto max-w-6xl px-6">
        <div
          className={cn(
            "grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center",
            reversed && "lg:direction-rtl"
          )}
          style={reversed ? { direction: "rtl" } : undefined}
        >
          {/* Text side */}
          <div style={reversed ? { direction: "ltr" } : undefined}>
            {badge && (
              <span className="inline-block text-xs font-semibold uppercase tracking-wider text-primary mb-3">
                {badge}
              </span>
            )}
            <h2 className="text-2xl lg:text-3xl font-bold text-foreground mb-4">
              {title}
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-6">
              {description}
            </p>
            {bullets && bullets.length > 0 && (
              <ul className="space-y-3 mb-6">
                {bullets.map((bullet, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-foreground">
                    <span className="mt-1 h-5 w-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="h-2 w-2 rounded-full bg-primary" />
                    </span>
                    {bullet}
                  </li>
                ))}
              </ul>
            )}
            {children}
          </div>

          {/* Visual side */}
          <div style={reversed ? { direction: "ltr" } : undefined} className="flex justify-center">
            {visual}
          </div>
        </div>
      </div>
    </section>
  )
}

export type { FeatureSplitProps }
