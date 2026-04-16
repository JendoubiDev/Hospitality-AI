"use client";

import { usePathname } from "next/navigation";
import { type ReactNode } from "react";

/**
 * Wraps page content with a fade+slide-up transition on route change.
 * Mobile: slide-up 8px + fade (Airbnb-style)
 * Desktop: fade only (subtle, doesn't distract)
 *
 * Uses key={pathname} to force remount → animation replays on every navigation.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div key={pathname} className="animate-page-in">
      {children}
    </div>
  );
}
