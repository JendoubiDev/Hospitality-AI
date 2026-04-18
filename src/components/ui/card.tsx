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

const CardDensityContext = React.createContext<CardDensity>("default")

const PADDING = {
  default: "p-[var(--card-padding-sm)] lg:p-[var(--card-padding)]",
  compact: "p-[var(--card-padding-compact-sm)] lg:p-[var(--card-padding-compact)]",
} as const

const PADDING_NO_TOP = {
  default: "p-[var(--card-padding-sm)] pt-0 lg:p-[var(--card-padding)] lg:pt-0",
  compact: "p-[var(--card-padding-compact-sm)] pt-0 lg:p-[var(--card-padding-compact)] lg:pt-0",
} as const

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  density?: CardDensity
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, density = "default", ...props }, ref) => (
    <CardDensityContext.Provider value={density}>
      <div
        ref={ref}
        data-density={density}
        className={cn(
          "rounded-[var(--radius-card)] border bg-card text-card-foreground shadow",
          className
        )}
        {...props}
      />
    </CardDensityContext.Provider>
  )
)
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => {
  const density = React.useContext(CardDensityContext)
  return (
    <div
      ref={ref}
      className={cn("flex flex-col space-y-2", PADDING[density], className)}
      {...props}
    />
  )
})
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
>(({ className, ...props }, ref) => {
  const density = React.useContext(CardDensityContext)
  return <div ref={ref} className={cn(PADDING_NO_TOP[density], className)} {...props} />
})
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => {
  const density = React.useContext(CardDensityContext)
  return (
    <div
      ref={ref}
      className={cn("flex items-center", PADDING_NO_TOP[density], className)}
      {...props}
    />
  )
})
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
export type { CardDensity, CardProps }
