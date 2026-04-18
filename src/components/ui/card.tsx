import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Surface container for grouped content.
 *
 * Compose with CardHeader, CardTitle, CardDescription, CardContent, CardFooter.
 * Use for product cards, dashboard tiles, or settings panels.
 *
 * Density is prop-driven and propagated to sub-components via a
 * `data-density` attribute + a single responsive CSS variable
 * (`--_current-card`). Sub-components use ONE Tailwind utility
 * (`p-card-current`) with no `lg:` modifier, which means local
 * overrides like `<CardHeader className="pb-3">` are not re-applied
 * by a later `@media` rule.
 *
 * Smart top-padding: when Card contains a CardHeader as a direct
 * child, subsequent CardContent / CardFooter get `pt-0` (the Header's
 * bottom padding handles separation). Standalone CardContent keeps
 * full padding on all sides — no hand-rolled `pt-X` override needed.
 *
 * - `default` → --card-padding-sm (mobile) / --card-padding (desktop)
 * - `compact` → --card-padding-compact-sm (mobile) / --card-padding-compact (desktop)
 *
 * No React context → Server-Component safe.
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

// Internal prop, injected by Card via cloneElement. Not part of the public API.
interface InternalSectionProps {
  _afterHeader?: boolean
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, density = "default", children, ...props }, ref) => {
    const kids = React.Children.toArray(children)
    const hasHeader = kids.some(
      (c) => React.isValidElement(c) && c.type === CardHeader
    )

    const processed = hasHeader
      ? kids.map((c) => {
          if (
            React.isValidElement(c) &&
            (c.type === CardContent || c.type === CardFooter)
          ) {
            return React.cloneElement(
              c as React.ReactElement<InternalSectionProps>,
              { _afterHeader: true }
            )
          }
          return c
        })
      : kids

    return (
      <div
        ref={ref}
        data-density={density}
        className={cn(
          "rounded-[var(--radius-card)] border bg-card text-card-foreground shadow",
          className
        )}
        {...props}
      >
        {processed}
      </div>
    )
  }
)
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-2 p-card-current", className)}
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
  React.HTMLAttributes<HTMLDivElement> & InternalSectionProps
>(({ className, _afterHeader, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("p-card-current", _afterHeader && "pt-0", className)}
    {...props}
  />
))
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & InternalSectionProps
>(({ className, _afterHeader, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex items-center p-card-current",
      _afterHeader && "pt-0",
      className
    )}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
export type { CardDensity, CardProps }
