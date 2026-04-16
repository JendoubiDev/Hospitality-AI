import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-button)] text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "border border-[var(--button-outline-border)] bg-[var(--button-outline-bg)] text-[var(--button-outline-fg)] shadow-sm hover:opacity-80",
        secondary:
          "bg-[var(--button-secondary-bg)] text-[var(--button-secondary-fg)] shadow-sm hover:opacity-90",
        ghost:
          "hover:bg-accent hover:text-accent-foreground",
        link:
          "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-12 px-6 py-3",
        sm:      "h-10 px-4 py-2 text-sm",
        lg:      "h-14 px-8 py-3.5 text-base",
        icon:    "h-12 w-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size:    "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /**
   * When true, renders the button as its child element.
   * Useful for wrapping Next.js <Link> or other custom elements.
   * @example <Button asChild><Link href="/dashboard">Dashboard</Link></Button>
   */
  asChild?: boolean
}

/**
 * Triggers an action or event.
 *
 * - Use `variant="default"` for the primary CTA — one per section.
 * - Use `variant="destructive"` for irreversible actions. Always confirm before executing.
 * - Use `variant="ghost"` for low-emphasis tertiary actions.
 * - For icon-only buttons, always add `aria-label`.
 *
 * @example
 * <Button variant="default" size="lg">Get started</Button>
 * <Button variant="outline" size="sm">Cancel</Button>
 * <Button size="icon" aria-label="Close"><X /></Button>
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
