import * as React from "react"
import { cn } from "../../lib/utils"

/**
 * Large stat counters in a row for social proof / impact numbers.
 *
 * @example
 * <FeatureStats
 *   badge="By the numbers"
 *   items={[
 *     { value: "30%", label: "Google review conversion" },
 *     { value: "< 90s", label: "Average booking time" },
 *     { value: "24/7", label: "AI Concierge availability" },
 *   ]}
 * />
 */

interface FeatureStatItem {
  value: string
  label: string
}

interface FeatureStatsProps {
  badge?: string
  title?: string
  items: FeatureStatItem[]
  className?: string
  bg?: "default" | "muted"
}

export function FeatureStats({
  badge,
  title,
  items,
  className,
  bg = "muted",
}: FeatureStatsProps) {
  return (
    <section
      className={cn(
        "py-16 lg:py-24",
        bg === "muted" && "bg-muted/50",
        className
      )}
    >
      <div className="mx-auto max-w-5xl px-6">
        {(badge || title) && (
          <div className="text-center mb-12">
            {badge && (
              <span className="inline-block text-xs font-semibold uppercase tracking-wider text-primary mb-3">
                {badge}
              </span>
            )}
            {title && (
              <h2 className="text-2xl lg:text-3xl font-bold text-foreground">
                {title}
              </h2>
            )}
          </div>
        )}

        <div
          className={cn(
            "grid gap-8 text-center",
            items.length === 2 && "grid-cols-2",
            items.length === 3 && "grid-cols-1 sm:grid-cols-3",
            items.length === 4 && "grid-cols-2 sm:grid-cols-4",
            items.length >= 5 && "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
          )}
        >
          {items.map((item, i) => (
            <div key={i} className="space-y-2">
              <div className="text-4xl lg:text-5xl font-bold text-primary">
                {item.value}
              </div>
              <div className="text-sm text-muted-foreground">
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export type { FeatureStatsProps, FeatureStatItem }
