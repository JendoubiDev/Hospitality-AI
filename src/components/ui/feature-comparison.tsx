import * as React from "react"
import { cn } from "../../lib/utils"
import { X, Check } from "lucide-react"

/**
 * Before/After or Us vs Them comparison section.
 * Two columns showing negative vs positive points.
 *
 * @example
 * <FeatureComparison
 *   badge="Why switch?"
 *   title="Before vs After"
 *   before={{ title: "Without Bedly", items: ["Manual emails", "No feedback"] }}
 *   after={{ title: "With Bedly", items: ["Auto review requests", "Private feedback loop"] }}
 * />
 */

interface ComparisonSide {
  title: string
  items: string[]
}

interface FeatureComparisonProps {
  badge?: string
  title?: string
  before: ComparisonSide
  after: ComparisonSide
  className?: string
}

export function FeatureComparison({
  badge,
  title,
  before,
  after,
  className,
}: FeatureComparisonProps) {
  return (
    <section
      className={cn(
        "py-16 lg:py-24",
        className
      )}
    >
      <div className="mx-auto max-w-4xl px-6">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* Before / Without */}
          <div className="rounded-2xl border border-border bg-muted/20 p-6 lg:p-8">
            <h3 className="font-semibold text-muted-foreground text-lg mb-6">
              {before.title}
            </h3>
            <ul className="space-y-4">
              {before.items.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-muted-foreground">
                  <span className="mt-0.5 h-5 w-5 rounded-full bg-muted flex items-center justify-center shrink-0">
                    <X size={12} className="text-muted-foreground" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* After / With */}
          <div className="rounded-2xl border-2 border-primary/30 bg-primary/5 p-6 lg:p-8">
            <h3 className="font-semibold text-foreground text-lg mb-6">
              {after.title}
            </h3>
            <ul className="space-y-4">
              {after.items.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-foreground">
                  <span className="mt-0.5 h-5 w-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Check size={12} className="text-primary" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

export type { FeatureComparisonProps, ComparisonSide }
