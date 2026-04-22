import * as React from "react"
import { cn } from "../../lib/utils"

/**
 * Full-width screenshot/mockup showcase section.
 * Centers a large visual with optional badge, title, and caption.
 *
 * @example
 * <FeatureShowcase
 *   badge="See it in action"
 *   title="The assistant lives in your dashboard"
 *   caption="Click the sparkle button to open the chat panel."
 * >
 *   <BrowserMockup><img src="/screenshot.png" /></BrowserMockup>
 * </FeatureShowcase>
 */

interface FeatureShowcaseProps {
  badge?: string
  title?: string
  caption?: string
  children: React.ReactNode
  className?: string
  bg?: "default" | "muted"
}

export function FeatureShowcase({
  badge,
  title,
  caption,
  children,
  className,
  bg = "default",
}: FeatureShowcaseProps) {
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
          <div className="text-center mb-10">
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

        <div className="flex justify-center">
          {children}
        </div>

        {caption && (
          <p className="text-center text-sm text-muted-foreground mt-6 max-w-2xl mx-auto">
            {caption}
          </p>
        )}
      </div>
    </section>
  )
}

export type { FeatureShowcaseProps }
