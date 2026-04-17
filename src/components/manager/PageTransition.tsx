"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Page transition wrapper.
 * Mobile: fade + slide-up 16px (Airbnb-style, 300ms)
 * Desktop: fade only (200ms)
 *
 * Re-triggers animation on every pathname change by toggling
 * a CSS class. Uses requestAnimationFrame double-raf trick
 * to ensure the browser resets the animation.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const prevPath = useRef(pathname);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (pathname === prevPath.current) return;
    prevPath.current = pathname;

    // Remove animation class, wait a frame, re-add it
    const el = ref.current;
    if (!el) return;

    el.style.opacity = "0";
    el.style.transform = "translateY(12px)";

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        el.style.transition = "opacity 0.3s ease-out, transform 0.3s ease-out";
        el.style.opacity = "1";
        el.style.transform = "translateY(0)";

        const cleanup = () => {
          el.style.transition = "";
          el.style.transform = "";
          el.removeEventListener("transitionend", cleanup);
        };
        el.addEventListener("transitionend", cleanup, { once: true });
      });
    });
  }, [pathname]);

  return (
    <div ref={ref} className="animate-page-in">
      {children}
    </div>
  );
}
