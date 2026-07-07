"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { computePrice, REVENUE_MODEL } from "@/lib/plans/revenue-model";

export interface EstimatorLabels {
  heading: string;
  subtitle: string;
  properties: string;
  units: string;
  monthly: string;
  annual: string;
  annualSave: string;
  perMonth: string;
  perYear: string;
  baseLabel: string;
  extraPropertiesLabel: string;
  unitsLabel: string;
  enterpriseTitle: string;
  enterpriseBody: string;
  enterpriseCta: string;
  chfNote: string;
  decrease: string;
  increase: string;
}

function Stepper({
  label, value, min, max, onChange, decreaseLabel, increaseLabel,
}: {
  label: string; value: number; min: number; max: number;
  onChange: (n: number) => void; decreaseLabel: string; increaseLabel: string;
}) {
  return (
    <div className="flex items-center justify-between py-3">
      <span className="text-base font-medium text-foreground">{label}</span>
      <div className="flex items-center gap-4">
        <Button
          variant="outline" size="icon" className="rounded-full h-9 w-9"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min} aria-label={decreaseLabel}
        >
          <Minus className="h-4 w-4" />
        </Button>
        <span className="w-8 text-center text-lg font-semibold tabular-nums">{value}</span>
        <Button
          variant="outline" size="icon" className="rounded-full h-9 w-9"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max} aria-label={increaseLabel}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-muted-foreground">
      <span>{label}</span>
      <span className="font-medium text-foreground tabular-nums">{value}</span>
    </div>
  );
}

/**
 * Interactive price estimator for the base + per-unit revenue model. Pure
 * display + local state; the arithmetic lives in `computePrice` (tested).
 */
export function PriceEstimator({
  labels,
  id,
  ctaLabel,
  ctaHref,
}: {
  labels: EstimatorLabels;
  id?: string;
  /** When set, renders a primary conversion CTA below the price (public pricing page). */
  ctaLabel?: string;
  ctaHref?: string;
}) {
  const [properties, setProperties] = useState(1);
  const [units, setUnits] = useState(1);
  const [annual, setAnnual] = useState(false);

  const price = computePrice({ properties, units });
  const amount = annual ? price.annual : price.monthly;
  const suffix = annual ? labels.perYear : labels.perMonth;
  // Breakdown line-items follow the selected period so they always reconcile
  // to the headline total (annual = ×10, matching computePrice's annual math).
  const periodMult = annual ? REVENUE_MODEL.annualMonthsCharged : 1;

  return (
    <section id={id} className="max-w-2xl mx-auto">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-foreground">{labels.heading}</h2>
        <p className="text-muted-foreground mt-1">{labels.subtitle}</p>
      </div>
      <Card>
        <CardContent className="p-6">
          <div className="divide-y divide-border">
            <Stepper
              label={labels.properties} value={properties} min={1} max={REVENUE_MODEL.enterpriseMaxProperties + 1}
              onChange={setProperties} decreaseLabel={labels.decrease} increaseLabel={labels.increase}
            />
            <Stepper
              label={labels.units} value={units} min={1} max={REVENUE_MODEL.enterpriseMaxUnits + 1}
              onChange={setUnits} decreaseLabel={labels.decrease} increaseLabel={labels.increase}
            />
          </div>

          <div className="mt-6">
            {price.requiresEnterprise ? (
              <div className="rounded-xl bg-muted/50 p-6 text-center">
                <p className="text-lg font-bold text-foreground">{labels.enterpriseTitle}</p>
                <p className="text-sm text-muted-foreground mt-1 mb-4">{labels.enterpriseBody}</p>
                <Button asChild><a href="mailto:hello@bedly.io">{labels.enterpriseCta}</a></Button>
              </div>
            ) : (
              <>
                <div className="flex justify-center mb-4">
                  <div className="inline-flex rounded-full border border-border p-1">
                    {([["m", labels.monthly, false], ["y", labels.annual, true]] as const).map(([k, text, isAnnual]) => (
                      <button
                        key={k}
                        onClick={() => setAnnual(isAnnual)}
                        className={cn(
                          "px-4 py-1.5 text-sm font-medium rounded-full transition-colors",
                          annual === isAnnual ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                        )}
                      >
                        {text}
                        {isAnnual && <span className="ml-1 text-xs opacity-80">{labels.annualSave}</span>}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="text-center">
                  <div className="text-4xl font-extrabold text-foreground">
                    €{amount}
                    <span className="text-base font-medium text-muted-foreground">{suffix}</span>
                  </div>
                </div>

                <div className="mt-5 space-y-1.5 text-sm border-t border-border pt-4">
                  <Row label={labels.baseLabel} value={`€${price.breakdown.base * periodMult}`} />
                  {price.breakdown.additionalProperties > 0 && (
                    <Row label={labels.extraPropertiesLabel} value={`€${price.breakdown.additionalProperties * periodMult}`} />
                  )}
                  <Row label={labels.unitsLabel} value={`€${price.breakdown.unitsTotal * periodMult}`} />
                </div>

                {ctaLabel && ctaHref && (
                  <Button asChild className="mt-6 w-full">
                    <a href={ctaHref}>{ctaLabel}</a>
                  </Button>
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>
      <p className="text-center text-xs text-muted-foreground mt-3">{labels.chfNote}</p>
    </section>
  );
}
