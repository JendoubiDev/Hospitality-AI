"use client";

import { useId, type ReactNode } from "react";

interface Props {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * Section wrapper: a small uppercase title with optional aside slot
 * for status pills / counters, followed by the children. Used to give
 * each below-fold block (Contratto, Pagamento, Check-in dati,
 * Bonifico in arrivo) a clear identity.
 */
export function BookingSection({ title, aside, children }: Props) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap px-1">
        <h3
          id={id}
          className="text-xs uppercase tracking-wider font-semibold text-foreground"
        >
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
