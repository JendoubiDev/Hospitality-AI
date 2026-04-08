"use client";

import { useBookingStore } from "../store";
import { EXTRAS, type Extra } from "../data";

function calcExtraPrice(extra: Extra, nights: number): number {
  switch (extra.unit) {
    case "person/night":
      return extra.price * nights; // simplified: 1 person
    case "night":
      return extra.price * nights;
    case "one-way":
    case "flat":
      return extra.price;
  }
}

function unitLabel(unit: Extra["unit"]): string {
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

  const extrasTotal = EXTRAS.filter((e) => selectedExtras.includes(e.id)).reduce(
    (sum, e) => sum + calcExtraPrice(e, nights),
    0
  );

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <h2 className="text-xl font-bold text-foreground mb-1">
          Add extras
        </h2>
        <p className="text-sm text-muted-foreground mb-5">
          Enhance your stay with these optional add-ons.
        </p>

        <div className="space-y-3">
          {EXTRAS.map((extra) => {
            const isSelected = selectedExtras.includes(extra.id);
            const totalPrice = calcExtraPrice(extra, nights);

            return (
              <button
                key={extra.id}
                type="button"
                onClick={() => toggleExtra(extra.id)}
                className={`w-full text-left flex items-center gap-4 rounded-2xl border-2 p-4 transition-all ${
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card hover:border-primary/30"
                }`}
              >
                <span className="text-2xl shrink-0">{extra.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-foreground text-sm">
                    {extra.name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    &euro;{extra.price}
                    {unitLabel(extra.unit)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold text-foreground">
                    &euro;{totalPrice}
                  </div>
                  <div
                    className={`w-5 h-5 rounded-md border-2 flex items-center justify-center mt-1 ml-auto transition-colors ${
                      isSelected
                        ? "bg-primary border-primary"
                        : "border-border"
                    }`}
                  >
                    {isSelected && (
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                        <path
                          d="M2.5 6l2.5 2.5 4.5-4.5"
                          stroke="white"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </div>
                </div>
              </button>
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
              &euro;{extrasTotal}
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={next}
          className="w-full rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
        >
          {selectedExtras.length > 0 ? "Continue" : "Skip \u2014 No extras"}
        </button>
      </div>
    </div>
  );
}
