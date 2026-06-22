"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { type BookingCurrency, normalizeCurrency } from "@/lib/currency";

export type Scope = "all" | string;
export type PropertyOption = {
  id: string;
  name: string;
  propertyType?: string | null;
  unitKinds?: { room: number; unit: number };
  currency?: string | null;
};

type ScopeContext = {
  scope: Scope;
  properties: PropertyOption[];
  setScope: (next: Scope) => Promise<void>;
  isLoading: boolean;
  /** Booking currency for a property in scope; EUR fallback for unknown ids. */
  currencyFor: (propertyId: string | null | undefined) => BookingCurrency;
};

const Ctx = createContext<ScopeContext | null>(null);

interface ProviderProps {
  children: ReactNode;
  initialScope: Scope;
  initialProperties: PropertyOption[];
}

/**
 * Hydrates from server-side props so first paint has the correct scope
 * with no client fetch and no flash. setScope persists to the server
 * cookie via /api/properties/switch and triggers router.refresh() so
 * server components re-render with the new scope.
 */
export function PropertyScopeProvider({ children, initialScope, initialProperties }: ProviderProps) {
  const router = useRouter();
  const { t } = useI18n();
  const [scope, setScopeState] = useState<Scope>(initialScope);
  const [properties] = useState<PropertyOption[]>(initialProperties);
  const [isLoading, setIsLoading] = useState(false);

  const setScope = useCallback(
    async (next: Scope) => {
      setIsLoading(true);
      try {
        const body = JSON.stringify({
          property_id: next === "all" ? null : next,
        });
        // If the POST fails (CSRF block, auth expired, network error), the
        // server cookie is NOT written. Updating local state anyway would
        // leave the host with a banner showing "viewing only X" while the
        // server keeps returning all properties — exactly the symptom we
        // shipped to prod on 27 May 2026. Check the response and surface a
        // toast so the host knows the action didn't take.
        const res = await fetch("/api/properties/switch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });
        if (!res.ok) {
          toast.error(t("scope.switchFailed"));
          return;
        }
        setScopeState(next);
        router.refresh();
      } catch {
        toast.error(t("scope.switchFailed"));
      } finally {
        setIsLoading(false);
      }
    },
    [router, t]
  );

  const currencyFor = useCallback(
    (propertyId: string | null | undefined): BookingCurrency =>
      normalizeCurrency(properties.find((p) => p.id === propertyId)?.currency),
    [properties],
  );

  const value = useMemo<ScopeContext>(
    () => ({ scope, properties, setScope, isLoading, currencyFor }),
    [scope, properties, setScope, isLoading, currencyFor]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useScope(): ScopeContext {
  const ctx = useContext(Ctx);
  if (!ctx) {
    throw new Error("useScope must be used inside <PropertyScopeProvider>");
  }
  return ctx;
}
