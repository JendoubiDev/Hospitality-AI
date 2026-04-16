"use client";

import { type ReactNode } from "react";
import { usePlan } from "@/lib/plans/context";
import { type Feature, requiredPlan, PLAN_LABELS, PLAN_PRICES } from "@/lib/plans/config";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lock, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";

interface FeatureGateProps {
  feature: Feature;
  children: ReactNode;
  /** Optional custom title for the upgrade prompt */
  title?: string;
}

/** Renders children if user has access, otherwise shows upgrade prompt */
export function FeatureGate({ feature, children, title }: FeatureGateProps) {
  const { has, loading } = usePlan();
  const { t } = useI18n();

  if (loading) return <>{children}</>;

  if (has(feature)) return <>{children}</>;

  const needed = requiredPlan(feature);

  return (
    <Card className="border-2 border-dashed border-border">
      <CardContent className="py-12 flex flex-col items-center text-center gap-4">
        <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
          <Lock size={20} className="text-muted-foreground" />
        </div>
        <div>
          <h3 className="font-semibold text-foreground text-lg">
            {title || t("featureGate.upgradeToUnlock")}
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            {t("featureGate.availableOn")}{" "}
            <Badge variant="secondary" className="mx-1">{PLAN_LABELS[needed]}</Badge>
            (€{PLAN_PRICES[needed]}{t("billing.perMonth")})
          </p>
        </div>
        <Button asChild>
          <Link href="/#pricing">
            {t("featureGate.upgradeTo")} {PLAN_LABELS[needed]} <ArrowRight size={16} />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

/** Inline badge that shows when a feature requires an upgrade */
export function UpgradeBadge({ feature }: { feature: Feature }) {
  const { has, loading } = usePlan();

  if (loading || has(feature)) return null;

  const needed = requiredPlan(feature);

  return (
    <Badge variant="secondary" className="text-xs gap-1">
      <Lock size={10} />
      {PLAN_LABELS[needed]}
    </Badge>
  );
}
