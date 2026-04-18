import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Surface container for grouped content.
 *
 * Compose with CardHeader, CardTitle, CardDescription, CardContent, CardFooter.
 * Use for product cards, dashboard tiles, or settings panels.
 *
 * Density is driven by semantic spacing tokens and propagated to sub-components
 * via a `data-density` attribute + CSS custom property inheritance. No React
 * context — Card stays safe to render in Server Components.
 *
 * - `default` → 1rem mobile / 1.5rem base (2rem Airbnb) desktop
 * - `compact` → 0.75rem mobile / 1rem base (1.25rem Airbnb) desktop — KPI tiles, quick tiles
 *
 * Sub-components use the real Tailwind utilities `p-card-current-sm` / `lg:p-card-current`,
 * so tailwind-merge correctly handles local overrides such as
 * `<CardHeader className="pb-3">`.
 *
 * @example
 * <Card density="compact">
 *   <CardContent>Metric tile</CardContent>
 * </Card>
 */

type CardDensity = "default" | "compact"

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  density?: CardDensity
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, density = "default", ...props }, ref) => (
    <div
      ref={ref}
      data-density={density}
      className={cn(
        "rounded-[var(--radius-card)] border bg-card text-card-foreground shadow",
        className
      )}
      {...props}
    />
  )
)
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex flex-col space-y-2 p-card-current-sm lg:p-card-current",
      className
    )}
    {...props}
  />
))
CardHeader.displayName = "CardHeader"

const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn("font-semibold leading-none tracking-tight", className)}
    {...props}
  />
))
CardTitle.displayName = "CardTitle"

const CardDescription = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
))
CardDescription.displayName = "CardDescription"

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "p-card-current-sm pt-0 lg:p-card-current lg:pt-0",
      className
    )}
    {...props}
  />
))
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex items-center p-card-current-sm pt-0 lg:p-card-current lg:pt-0",
      className
    )}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
export type { CardDensity, CardProps }
