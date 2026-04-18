import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Surface container for grouped content.
 *
 * Compose with CardHeader, CardTitle, CardDescription, CardContent, CardFooter.
 * Use for product cards, dashboard tiles, or settings panels.
 *
 * Padding is driven by semantic tokens. Switch density via the `density` prop:
 * - `default` → `--card-padding-sm` / `--card-padding` (content cards)
 * - `compact` → `--card-padding-compact-sm` / `--card-padding-compact` (KPI tiles, quick actions)
 *
 * Density is passed down via CSS custom property inheritance, so sub-components
 * stay server-compatible (no React context required).
 *
 * @example
 * <Card>
 *   <CardHeader>
 *     <CardTitle>Plan</CardTitle>
 *     <CardDescription>Manage your subscription</CardDescription>
 *   </CardHeader>
 *   <CardContent>Content here</CardContent>
 *   <CardFooter><Button>Upgrade</Button></CardFooter>
 * </Card>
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

function densityStyle(density: CardDensity): React.CSSProperties {
  if (density === "compact") {
    return {
      ["--_card-p-sm" as string]: "var(--card-padding-compact-sm)",
      ["--_card-p" as string]: "var(--card-padding-compact)",
    }
  }
  return {
    ["--_card-p-sm" as string]: "var(--card-padding-sm)",
    ["--_card-p" as string]: "var(--card-padding)",
  }
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, density = "default", style, ...props }, ref) => (
    <div
      ref={ref}
      data-density={density}
      style={{ ...densityStyle(density), ...style }}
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
      "flex flex-col space-y-2 p-[var(--_card-p-sm,var(--card-padding-sm))] lg:p-[var(--_card-p,var(--card-padding))]",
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
      "p-[var(--_card-p-sm,var(--card-padding-sm))] pt-0 lg:p-[var(--_card-p,var(--card-padding))] lg:pt-0",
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
      "flex items-center p-[var(--_card-p-sm,var(--card-padding-sm))] pt-0 lg:p-[var(--_card-p,var(--card-padding))] lg:pt-0",
      className
    )}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
export type { CardDensity, CardProps }
