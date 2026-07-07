"use client";

import { createContext, useContext, useState, useEffect, useMemo, type ReactNode } from "react";
import { type Plan, type Feature, type BillingModel, PLAN_LIMITS, effectivePlanConfig } from "./config";

export function computeClientConfig(plan: Plan, billingModel: BillingModel) {
  return effectivePlanConfig(plan, billingModel);
}

interface PlanContextType {
  plan: Plan;
  billingModel: BillingModel;
  loading: boolean;
  has: (feature: Feature) => boolean;
  canAdd: (currentRoomCount: number) => boolean;
  limits: { maxRooms: number; maxProperties: number };
  propertyId: string;
  propertyName: string;
  propertyInitials: string;
  propertyTagline: string;
  propertyLogo: string;
}

const PlanContext = createContext<PlanContextType>({
  plan: "free",
  billingModel: "legacy",
  loading: true,
  has: () => false,
  canAdd: () => false,
  limits: PLAN_LIMITS.free,
  propertyId: "",
  propertyName: "",
  propertyInitials: "",
  propertyTagline: "",
  propertyLogo: "",
});

export function PlanProvider({ children }: { children: ReactNode }) {
  const [plan, setPlan] = useState<Plan>("free");
  const [billingModel, setBillingModel] = useState<BillingModel>("legacy");
  const [loading, setLoading] = useState(true);
  const [propertyId, setPropertyId] = useState("");
  const [propertyName, setPropertyName] = useState("");
  const [propertyTagline, setPropertyTagline] = useState("");
  const [propertyLogo, setPropertyLogo] = useState("");

  useEffect(() => {
    fetch("/api/property")
      .then((r) => r.json())
      .then((data) => {
        // Source of truth is the `plan` root column (migration 070).
        // Fall back to settings.plan for properties that haven't been
        // migrated yet, or where the gift-code path wrote both.
        const planFromDb = data?.plan ?? data?.settings?.plan;
        if (planFromDb) setPlan(planFromDb as Plan);
        const billingModelFromDb = data?.billing_model ?? data?.settings?.billing_model;
        if (billingModelFromDb) setBillingModel(billingModelFromDb as BillingModel);
        if (data?.id) setPropertyId(data.id);
        if (data?.name) setPropertyName(data.name);
        if (data?.settings?.tagline) setPropertyTagline(data.settings.tagline);
        if (data?.settings?.logoUrl) setPropertyLogo(data.settings.logoUrl);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const propertyInitials = useMemo(
    () =>
      propertyName
        .split(" ")
        .map((w: string) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2),
    [propertyName]
  );

  // P-M11: memoize so usePlan() consumers don't re-render on unrelated parent
  // state changes. has/canAdd were fresh closures each render before this.
  const value = useMemo<PlanContextType>(
    () => ({
      plan,
      billingModel,
      loading,
      has: (feature: Feature) => computeClientConfig(plan, billingModel).features.includes(feature),
      canAdd: (currentRoomCount: number) => currentRoomCount < computeClientConfig(plan, billingModel).limits.maxRooms,
      limits: computeClientConfig(plan, billingModel).limits,
      propertyId,
      propertyName,
      propertyInitials,
      propertyTagline,
      propertyLogo,
    }),
    [plan, billingModel, loading, propertyId, propertyName, propertyInitials, propertyTagline, propertyLogo]
  );

  return (
    <PlanContext.Provider value={value}>
      {children}
    </PlanContext.Provider>
  );
}

export function usePlan() {
  return useContext(PlanContext);
}
