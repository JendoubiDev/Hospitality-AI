import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-[var(--radius-badge)] border px-4 py-1.5 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80",
        outline:
          "text-foreground",
        success:
          "border-transparent bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200",
        warning:
          "border-transparent bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-200",
        info:
          "border-transparent bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border-blue-200",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

/**
 * Non-interactive label for status, category, or metadata.
 *
 * - Never use badges as interactive elements (no onClick) — use Button instead.
 * - Use `variant="destructive"` for errors, not warnings.
 * - Keep text under 20 characters.
 *
 * @example
 * <Badge variant="success">Active</Badge>
 * <Badge variant="destructive">Failed</Badge>
 * <Badge variant="outline">Draft</Badge>
 */
function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
