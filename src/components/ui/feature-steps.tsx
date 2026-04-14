import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * "How it works" steps section for marketing pages.
 *
 * Displays a badge, title, and a 3-column grid of steps with icons.
 * Each step has an icon in a rounded container, a title, and a description.
 *
 * @example
 * <FeatureSteps
 *   badge="Get started in minutes"
 *   title="Zero data entry."
 *   steps={[
 *     { icon: <ClipboardList size={24} />, title: "Book", desc: "CRM fills automatically." },
 *   ]}
 * />
 */

interface FeatureStep {
  icon: React.ReactNode
  title: string
  desc: string
}

interface FeatureStepsProps {
  badge: string
  title: string
  steps: FeatureStep[]
  className?: string
}

function FeatureSteps({
  badge,
  title,
  steps,
  className,
}: FeatureStepsProps) {
  return (
    <section className={cn(className)}>
      <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <p className="text-sm font-semibold text-primary mb-3">{badge}</p>
        <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
          {title}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
          {steps.map((step) => (
            <div key={step.title}>
              <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                {step.icon}
              </div>
              <h3 className="text-xl font-bold text-foreground mb-2">{step.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export { FeatureSteps }
export type { FeatureStepsProps, FeatureStep }
