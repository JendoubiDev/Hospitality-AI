"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

/**
 * Page transition wrapper.
 * Fades + slides content on every route change.
 * Uses a counter key to force CSS animation replay.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [animKey, setAnimKey] = useState(0);

  useEffect(() => {
    // Increment key on every pathname change to force animation replay
    requestAnimationFrame(() => setAnimKey((k) => k + 1));
  }, [pathname]);

  return (
    <div
      key={animKey}
      className="animate-page-in"
    >
      {children}
    </div>
  );
}
