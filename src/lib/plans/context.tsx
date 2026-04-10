"use client";

import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { type Plan, type Feature, hasFeature, canAddRoom, PLAN_LIMITS } from "./config";

interface PlanContextType {
  plan: Plan;
  loading: boolean;
  has: (feature: Feature) => boolean;
  canAdd: (currentRoomCount: number) => boolean;
  limits: { maxRooms: number; maxProperties: number };
}

const PlanContext = createContext<PlanContextType>({
  plan: "free",
  loading: true,
  has: () => false,
  canAdd: () => false,
  limits: PLAN_LIMITS.free,
});

export function PlanProvider({ children }: { children: ReactNode }) {
  // TODO: switch to "free" when Stripe billing is integrated
  const [plan, setPlan] = useState<Plan>("business");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/property")
      .then((r) => r.json())
      .then((data) => {
        if (data?.settings?.plan) {
          setPlan(data.settings.plan as Plan);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const value: PlanContextType = {
    plan,
    loading,
    has: (feature: Feature) => hasFeature(plan, feature),
    canAdd: (currentRoomCount: number) => canAddRoom(plan, currentRoomCount),
    limits: PLAN_LIMITS[plan],
  };

  return (
    <PlanContext.Provider value={value}>
      {children}
    </PlanContext.Provider>
  );
}

export function usePlan() {
  return useContext(PlanContext);
}
