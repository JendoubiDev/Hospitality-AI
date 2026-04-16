"use client";

import { type ReactNode } from "react";

/**
 * Wraps list children with staggered fade+slide-up animation.
 * Each child gets a CSS animation-delay based on its index.
 * Max stagger: 6 items (items beyond 6 appear at the same time).
 */
export function AnimatedList({
  children,
  className,
  staggerMs = 50,
}: {
  children: ReactNode;
  className?: string;
  staggerMs?: number;
}) {
  const items = Array.isArray(children) ? children : [children];

  return (
    <div className={className}>
      {items.map((child, i) => (
        <div
          key={i}
          className="animate-[list-item-in_0.3s_ease-out_both]"
          style={{ animationDelay: `${Math.min(i, 6) * staggerMs}ms` }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}
