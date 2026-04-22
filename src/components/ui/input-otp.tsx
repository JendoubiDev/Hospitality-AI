"use client"

import * as React from "react"
import { OTPInput, OTPInputContext } from "input-otp"
import { Minus } from "lucide-react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const InputOTP = React.forwardRef<
  React.ComponentRef<typeof OTPInput>,
  React.ComponentPropsWithoutRef<typeof OTPInput>
>(({ className, containerClassName, ...props }, ref) => (
  <OTPInput
    ref={ref}
    containerClassName={cn("flex items-center gap-2 has-[:disabled]:opacity-50", containerClassName)}
    className={cn("disabled:cursor-not-allowed", className)}
    {...props}
  />
))
InputOTP.displayName = "InputOTP"

// Group sets the horizontal rhythm between slots.
// - `adjacent` (default) — slots touch; borders are shared via the slot's
//   `border-y border-r` + first/last corner rounding.
// - `separated` — gap between slots; pair with `layout="separated"` on
//   InputOTPSlot so each slot gets its own full border + rounded corners.
const inputOTPGroupVariants = cva("flex items-center", {
  variants: {
    layout: {
      adjacent: "",
      separated: "gap-2",
    },
  },
  defaultVariants: {
    layout: "adjacent",
  },
})

const InputOTPGroup = React.forwardRef<
  React.ComponentRef<"div">,
  React.ComponentPropsWithoutRef<"div"> & VariantProps<typeof inputOTPGroupVariants>
>(({ className, layout, ...props }, ref) => (
  <div ref={ref} className={cn(inputOTPGroupVariants({ layout }), className)} {...props} />
))
InputOTPGroup.displayName = "InputOTPGroup"

// Slot size + layout.
// - `size="default"` — 36x36 square, text-sm. Use for compact inline forms.
// - `size="lg"` — taller and slightly narrower (h-14 w-12) with larger
//   bold typography. Use for hero verify pages (signup, 2FA).
// - `layout="adjacent"` — touches the neighbouring slot; borders are
//   shared so a run of N slots reads as one segmented input.
// - `layout="separated"` — each slot is its own rounded box with a full
//   border. Pair with `layout="separated"` on the enclosing group.
const inputOTPSlotVariants = cva(
  "relative flex items-center justify-center shadow-sm transition-all",
  {
    variants: {
      size: {
        default: "h-9 w-9 text-sm",
        lg: "h-14 w-12 text-xl font-semibold",
      },
      layout: {
        adjacent:
          "border-y border-r border-input first:rounded-l-lg first:border-l last:rounded-r-lg",
        separated: "rounded-lg border border-input",
      },
    },
    defaultVariants: {
      size: "default",
      layout: "adjacent",
    },
  }
)

interface InputOTPSlotProps
  extends React.ComponentPropsWithoutRef<"div">,
    VariantProps<typeof inputOTPSlotVariants> {
  index: number
}

const InputOTPSlot = React.forwardRef<React.ComponentRef<"div">, InputOTPSlotProps>(
  ({ index, className, size, layout, ...props }, ref) => {
    const inputOTPContext = React.useContext(OTPInputContext)
    const slot = inputOTPContext.slots[index]
    const char = slot?.char
    const hasFakeCaret = slot?.hasFakeCaret
    const isActive = slot?.isActive

    return (
      <div
        ref={ref}
        className={cn(
          inputOTPSlotVariants({ size, layout }),
          isActive && "z-10 ring-1 ring-ring",
          className
        )}
        {...props}
      >
        {char}
        {hasFakeCaret && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-4 w-px animate-caret-blink bg-foreground duration-1000" />
          </div>
        )}
      </div>
    )
  }
)
InputOTPSlot.displayName = "InputOTPSlot"

const InputOTPSeparator = React.forwardRef<
  React.ComponentRef<"div">,
  React.ComponentPropsWithoutRef<"div">
>(({ ...props }, ref) => (
  <div ref={ref} role="separator" {...props}>
    <Minus />
  </div>
))
InputOTPSeparator.displayName = "InputOTPSeparator"

export {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  InputOTPSeparator,
  inputOTPGroupVariants,
  inputOTPSlotVariants,
}
