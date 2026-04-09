import * as React from "react"
import { cn } from "@/lib/utils"

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

/**
 * Single-line text field.
 *
 * - Always pair with a `<Label>` via `htmlFor` / `id`.
 * - Add `aria-invalid={!!error}` and `aria-describedby` for error messages.
 * - Use `type="email"`, `type="password"`, etc. for semantic input types.
 *
 * @example
 * <div className="flex flex-col gap-1.5">
 *   <Label htmlFor="email">Email</Label>
 *   <Input id="email" type="email" placeholder="name@example.com" />
 * </div>
 */
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-12 w-full rounded-xl border border-input bg-background px-4 py-3 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
