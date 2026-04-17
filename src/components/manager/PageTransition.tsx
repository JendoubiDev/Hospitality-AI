"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";

const ANIM_CLASS = "page-transitioning";
const ANIM_DURATION = 350;

/**
 * Replays a CSS animation on every route change.
 * Uses usePathname + DOM class toggle with forced reflow.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.getElementById("page-root");
    if (!root) return;

    // Apply transition: reset opacity, then animate in
    root.style.opacity = "0";
    root.style.transform = "translateY(20px)";
    root.style.transition = "none";

    // Force reflow
    void root.getBoundingClientRect();

    // Animate in
    root.style.transition = `opacity ${ANIM_DURATION}ms cubic-bezier(0.32, 0.72, 0, 1), transform ${ANIM_DURATION}ms cubic-bezier(0.32, 0.72, 0, 1)`;
    root.style.opacity = "1";
    root.style.transform = "translateY(0)";

    const timer = setTimeout(() => {
      root.style.transition = "";
      root.style.transform = "";
      root.style.opacity = "";
    }, ANIM_DURATION + 50);

    return () => clearTimeout(timer);
  }, [pathname]);

  return (
    <div id="page-root">
      {children}
    </div>
  );
}
