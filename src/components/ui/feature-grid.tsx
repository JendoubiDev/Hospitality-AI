import * as React from "react"
import { cn } from "@/lib/utils"
import { Card, CardContent } from "./card"

/**
 * Feature grid section for marketing pages.
 *
 * Displays a badge, title, and a responsive grid of feature cards with icons.
 * Each card stretches to equal height within its row.
 *
 * @example
 * <FeatureGrid
 *   badge="What it can do"
 *   title="Every detail at hand"
 *   items={[
 *     { icon: <Users size={20} />, title: "Profiles", desc: "Auto-created from bookings." },
 *   ]}
 * />
 */

interface FeatureGridItem {
  icon: React.ReactNode
  title: string
  desc: string
}

interface FeatureGridProps {
  badge: string
  title: string
  items: FeatureGridItem[]
  className?: string
  columns?: 2 | 3
}

function FeatureGrid({
  badge,
  title,
  items,
  className,
  columns = 3,
}: FeatureGridProps) {
  return (
    <section className={cn("bg-muted/50", className)}>
      <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <p className="text-sm font-semibold text-primary mb-3">{badge}</p>
        <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
          {title}
        </h2>

        <div
          className={cn(
            "grid grid-cols-1 md:grid-cols-2 gap-8",
            columns === 3 && "lg:grid-cols-3"
          )}
        >
          {items.map((item) => (
            <div key={item.title} className="h-full">
              <Card className="h-full">
                <CardContent className="p-6 space-y-3 h-full">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    {item.icon}
                  </div>
                  <h3 className="font-bold text-foreground">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export { FeatureGrid }
export type { FeatureGridProps, FeatureGridItem }
