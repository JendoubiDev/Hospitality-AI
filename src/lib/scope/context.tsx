"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

export type Scope = "all" | string;
export type PropertyOption = { id: string; name: string };

type ScopeContext = {
  scope: Scope;
  properties: PropertyOption[];
  setScope: (next: Scope) => Promise<void>;
  isLoading: boolean;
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
        await fetch("/api/properties/switch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });
        setScopeState(next);
        router.refresh();
      } finally {
        setIsLoading(false);
      }
    },
    [router]
  );

  const value = useMemo<ScopeContext>(
    () => ({ scope, properties, setScope, isLoading }),
    [scope, properties, setScope, isLoading]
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
