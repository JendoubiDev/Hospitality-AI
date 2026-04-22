import * as React from "react"
import { cn } from "../../lib/utils"

/**
 * Phone mockup frame that wraps a screenshot or content.
 *
 * @example
 * <PhoneMockup>
 *   <img src="/screenshots/assistant-chat.png" alt="Assistant chat" />
 * </PhoneMockup>
 */

interface PhoneMockupProps {
  children: React.ReactNode
  className?: string
}

export function PhoneMockup({ children, className }: PhoneMockupProps) {
  return (
    <div className={cn("relative mx-auto", className)} style={{ width: 320 }}>
      {/* Phone frame */}
      <div className="relative rounded-[2.5rem] border-[8px] border-foreground/90 bg-foreground/90 shadow-2xl overflow-hidden">
        {/* Notch */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-6 bg-foreground/90 rounded-b-2xl z-10" />
        {/* Screen */}
        <div className="relative rounded-[2rem] overflow-hidden bg-background aspect-[9/19.5]">
          {children}
        </div>
      </div>
    </div>
  )
}

/**
 * Browser mockup frame that wraps a screenshot or content.
 *
 * @example
 * <BrowserMockup url="staging.bedly.io/manager/reviews">
 *   <img src="/screenshots/reviews-dashboard.png" alt="Reviews" />
 * </BrowserMockup>
 */

interface BrowserMockupProps {
  children: React.ReactNode
  url?: string
  className?: string
}

export function BrowserMockup({ children, url, className }: BrowserMockupProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border shadow-2xl overflow-hidden bg-background w-full max-w-4xl",
        className
      )}
    >
      {/* Browser chrome */}
      <div className="flex items-center gap-2 px-4 py-3 bg-muted/50 border-b border-border">
        <div className="flex gap-1.5">
          <div className="h-3 w-3 rounded-full bg-red-400/80" />
          <div className="h-3 w-3 rounded-full bg-yellow-400/80" />
          <div className="h-3 w-3 rounded-full bg-green-400/80" />
        </div>
        {url && (
          <div className="flex-1 mx-4">
            <div className="bg-background rounded-md px-3 py-1 text-xs text-muted-foreground font-mono truncate max-w-sm mx-auto">
              {url}
            </div>
          </div>
        )}
      </div>
      {/* Content */}
      <div className="overflow-hidden">
        {children}
      </div>
    </div>
  )
}

export type { PhoneMockupProps, BrowserMockupProps }
