"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Page transition — directly manipulates DOM classes
 * to replay CSS animation on route change.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const divRef = useRef<HTMLDivElement>(null);
  const isFirst = useRef(true);

  useEffect(() => {
    // Skip animation on first mount (already applied via className)
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }

    const el = divRef.current;
    if (!el) return;

    // Remove class → force reflow → re-add class
    el.classList.remove("animate-page-in");
    // Force browser reflow (sync)
    void el.offsetHeight;
    el.classList.add("animate-page-in");
  }, [pathname]);

  return (
    <div ref={divRef} className="animate-page-in">
      {children}
    </div>
  );
}
