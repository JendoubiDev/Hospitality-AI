import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "../../lib/utils"

const alertVariants = cva(
  "relative w-full rounded-lg border px-4 py-3 text-sm flex items-center gap-3 [&>svg]:shrink-0 [&>svg]:text-foreground",
  {
    variants: {
      variant: {
        default:
          "bg-background text-foreground",
        destructive:
          "border-destructive/50 text-destructive dark:border-destructive [&>svg]:text-destructive",
        success:
          "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 [&>svg]:text-emerald-600",
        warning:
          "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200 [&>svg]:text-amber-600",
        info:
          "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200 [&>svg]:text-sky-600",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

/**
 * Non-blocking feedback message. Uses flex layout for icon + text alignment.
 *
 * **Usage rules:**
 * - **Short message (1 line):** Use Icon + AlertTitle only. No Description.
 * - **Message with context:** Use Icon + wrapper div containing AlertTitle + AlertDescription.
 *
 * **Variants:**
 * - `destructive` — action failed or data may be lost
 * - `success` — completed action
 * - `warning` — cautionary information
 * - `info` — neutral tips and notices
 *
 * @example
 * // Short message — title only
 * <Alert variant="info">
 *   <Sparkles className="h-4 w-4" />
 *   <AlertTitle>You're exploring a demo.</AlertTitle>
 * </Alert>
 *
 * // With context — title + description in wrapper
 * <Alert variant="destructive">
 *   <AlertCircle className="h-4 w-4" />
 *   <div>
 *     <AlertTitle>Payment failed</AlertTitle>
 *     <AlertDescription>Please update your card in Settings.</AlertDescription>
 *   </div>
 * </Alert>
 */
const Alert = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>
>(({ className, variant, ...props }, ref) => (
  <div
    ref={ref}
    role="alert"
    className={cn(alertVariants({ variant }), className)}
    {...props}
  />
))
Alert.displayName = "Alert"

const AlertTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h5
    ref={ref}
    className={cn("font-medium leading-none tracking-tight", className)}
    {...props}
  />
))
AlertTitle.displayName = "AlertTitle"

const AlertDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("text-sm [&_p]:leading-relaxed", className)}
    {...props}
  />
))
AlertDescription.displayName = "AlertDescription"

export { Alert, AlertTitle, AlertDescription }
