"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, Pencil, CheckCircle2 } from "lucide-react";
import type { WizardGuest } from "../types";

interface Step3OthersProps {
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  guests: WizardGuest[];
  expectedHeadcount: number;
  onEditGuest: (index: number) => void;
  onBack: () => void;
  onContinue: () => void;
}

/**
 * Step 3 — review summary for multi-guest bookings.
 *
 * The booker reaches this step only when `expectedHeadcount > 1`, after
 * cycling through Step1/1b/2 for every guest (see wizard page.tsx —
 * Step2 "Continue" increments currentGuestIndex and loops back to
 * Step1 until all slots are filled, then arrives here).
 *
 * Each row is clickable: tapping a guest jumps the wizard back to that
 * guest's Step2Verify with `currentGuestIndex` rewound, so the booker
 * can edit anything before final consent.
 *
 * Solo travellers skip this step entirely from the wizard's logic
 * (Step2 goes straight to "consent"). The `expectedHeadcount === 1`
 * branch here is just a defensive fallback if someone hits the URL
 * with `?step=others` on a solo booking.
 */
export function Step3Others({
  tt,
  guests,
  expectedHeadcount,
  onEditGuest,
  onBack,
  onContinue,
}: Step3OthersProps) {
  if (expectedHeadcount <= 1) {
    return (
      <Card>
        <CardContent className="space-y-5 pt-6 text-center">
          <h2 className="text-xl font-bold text-foreground">{tt("wizard.step3.alone")}</h2>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.step3.skipToConfirm")}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onBack}>
              {tt("wizard.back")}
            </Button>
            <Button className="flex-1" onClick={onContinue}>
              {tt("wizard.continue")}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Show only the guests that actually have data (the booker plus any
  // additional guests the user has cycled through). Trailing empties
  // can exist if the user jumps to this step manually with ?step=others.
  const filledGuests = guests.filter((g, idx) =>
    idx === 0 ? true : !!(g.firstName || g.lastName || g.docNumber),
  );

  const isComplete = filledGuests.length === expectedHeadcount;

  return (
    <Card>
      <CardContent className="space-y-5 pt-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-primary shrink-0" />
            <h2 className="text-xl font-bold text-foreground">
              {tt("wizard.step3.title")}
            </h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.step3.summarySubtitle")
              .replace("{filled}", String(filledGuests.length))
              .replace("{total}", String(expectedHeadcount))}
          </p>
        </div>

        <ul className="space-y-2">
          {guests.slice(0, expectedHeadcount).map((g, idx) => {
            const isEmpty = idx > 0 && !g.firstName && !g.lastName && !g.docNumber;
            return (
              <li
                key={idx}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${
                  isEmpty ? "border-amber-200 bg-amber-50/50" : "border-border"
                }`}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground">
                  {idx + 1}
                </div>
                <div className="min-w-0 flex-1">
                  {isEmpty ? (
                    <p className="text-sm text-amber-800">
                      {tt("wizard.step3.guestEmpty")}
                    </p>
                  ) : (
                    <>
                      <p className="truncate font-medium text-foreground">
                        {g.firstName} {g.lastName}
                        {g.isMinor && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({tt("manifest.minor")})
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {g.docType ? tt(`manifest.doc${g.docType
                          .split("_")
                          .map((s) => s[0].toUpperCase() + s.slice(1))
                          .join("")}` as Parameters<typeof import("@/lib/i18n/translations").t>[0]) : ""}
                        {g.docNumber ? ` · ${g.docNumber}` : ""}
                      </p>
                    </>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onEditGuest(idx)}
                  aria-label={tt("wizard.step3.editGuest")}
                >
                  <Pencil size={14} />
                  {isEmpty ? tt("wizard.step3.addGuest") : tt("wizard.step3.editGuest")}
                </Button>
              </li>
            );
          })}
        </ul>

        {isComplete && (
          <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            <CheckCircle2 size={16} className="shrink-0 text-green-600" />
            {tt("wizard.step3.allReady")}
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1" onClick={onBack}>
            {tt("wizard.back")}
          </Button>
          <Button
            className="flex-1"
            onClick={onContinue}
            disabled={!isComplete}
          >
            {tt("wizard.continue")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
