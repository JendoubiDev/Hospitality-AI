"use client";

import { usePathname } from "next/navigation";
import { useRef, useEffect, useState, type ReactNode } from "react";

/**
 * Wraps page content with a fade+slide-up transition on route change.
 * Mobile: slide-up 12px + fade (Airbnb-style)
 * Desktop: fade only (subtle, doesn't distract)
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [isAnimating, setIsAnimating] = useState(false);
  const prevPathname = useRef(pathname);

  useEffect(() => {
    if (pathname !== prevPathname.current) {
      prevPathname.current = pathname;
      setIsAnimating(true);
      // Reset after animation completes
      const timer = setTimeout(() => setIsAnimating(false), 250);
      return () => clearTimeout(timer);
    }
  }, [pathname]);

  return (
    <div
      key={pathname}
      className={isAnimating || !prevPathname.current ? "animate-page-in" : ""}
      style={{ willChange: isAnimating ? "transform, opacity" : "auto" }}
    >
      {children}
    </div>
  );
}
