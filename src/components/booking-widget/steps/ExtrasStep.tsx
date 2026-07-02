"use client";

import { useEffect } from "react";
import { useBookingStore } from "../store";
import { useWidgetData, type WidgetExtra } from "../WidgetDataProvider";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { analytics } from "@/lib/analytics/events";
import { formatMoney } from "@/lib/currency";
import { useWidgetLocale } from "../use-widget-locale";

function calcExtraPrice(extra: WidgetExtra, nights: number): number {
  switch (extra.unit) {
    case "person/night":
      return extra.price * nights;
    case "night":
      return extra.price * nights;
    case "one-way":
    case "flat":
      return extra.price;
  }
}

function unitLabel(unit: WidgetExtra["unit"]): string {
  switch (unit) {
    case "person/night":
      return "/person/night";
    case "night":
      return "/night";
    case "one-way":
      return " one-way";
    case "flat":
      return " flat";
  }
}

export default function ExtrasStep() {
  const { selectedExtras, toggleExtra, nights, next } = useBookingStore();
  const setHasExtras = useBookingStore((s) => s.setHasExtras);
  const { extras: EXTRAS, currency } = useWidgetData();
  const locale: Locale = useWidgetLocale();
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

  // Safety net: if this step is ever reached for a property with no active
  // extras (e.g. before StepContent's sync runs), mark it and auto-advance so
  // the guest never sees an empty "Extra" step. Mirrors ArrivalTimeStep.
  const noExtras = EXTRAS.length === 0;
  useEffect(() => {
    if (noExtras) {
      setHasExtras(false);
      next();
    }
  }, [noExtras, setHasExtras, next]);
  if (noExtras) return null;

  const extrasTotal = EXTRAS.filter((e) => selectedExtras.includes(e.id)).reduce(
    (sum, e) => sum + calcExtraPrice(e, nights),
    0
  );

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <h2 className="text-xl font-bold text-foreground mb-1">
          {tt("widget.extras.title")}
        </h2>
        <p className="text-base text-muted-foreground mb-5">
          {tt("widget.extras.subtitle")}
        </p>

        <div className="space-y-3">
          {EXTRAS.map((extra) => {
            const isSelected = selectedExtras.includes(extra.id);
            const totalPrice = calcExtraPrice(extra, nights);

            return (
              <Card
                key={extra.id}
                className={cn(
                  "cursor-pointer transition-all border-2",
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/30"
                )}
                onClick={() => toggleExtra(extra.id)}
              >
                <CardContent className="p-4 flex items-center gap-4">
                  <span className="text-2xl shrink-0">{extra.icon || "✨"}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-foreground text-base">
                      {extra.name}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {formatMoney(extra.price, currency)}
                      {unitLabel(extra.unit)}
                    </div>
                  </div>
                  <div className="text-right shrink-0 flex flex-col items-end gap-1">
                    <div className="text-sm font-semibold text-foreground">
                      {formatMoney(totalPrice, currency)}
                    </div>
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleExtra(extra.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="h-5 w-5"
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        {extrasTotal > 0 && (
          <div className="text-sm text-muted-foreground text-center mb-2">
            Extras total:{" "}
            <span className="font-semibold text-foreground">
              {formatMoney(extrasTotal, currency)}
            </span>
          </div>
        )}
        <Button
          onClick={() => { const sel = EXTRAS.filter((e) => selectedExtras.includes(e.id)); if (sel.length > 0) analytics.bookingExtrasAdded(sel.map((e) => e.name), extrasTotal); next(); }}
          className="w-full rounded-xl py-3.5 h-auto"
        >
          {selectedExtras.length > 0 ? tt("widget.common.continue") : tt("widget.extras.skipNoExtras")}
        </Button>
      </div>
    </div>
  );
}
