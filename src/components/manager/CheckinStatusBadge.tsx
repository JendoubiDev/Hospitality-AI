"use client";

import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Clock, ScanLine, CheckCircle2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

/**
 * 3-state aggregated check-in badge for the host dashboard (#240).
 *
 *   pending   → no documents uploaded by any guest yet
 *   in_review → ≥1 document uploaded, compliance not yet submitted
 *   complete  → compliance_submissions.success=true exists for this booking
 *
 * Replaces the per-guest 5-state ManifestBadge as the primary status
 * surface. The per-guest verification badge still lives inside
 * BookingGuestsSection for granular host action ("which guest hasn't
 * uploaded yet"), but the booking-level badge here is what the host
 * scans the bookings list with.
 *
 * Source of truth: GET /api/manager/bookings/[id]/guests returns
 * `checkinStatus` computed server-side from booking_guests + the
 * compliance_submissions table.
 */
export type CheckinAggregateStatus = "pending" | "in_review" | "complete";

export function CheckinStatusBadge({ status }: { status: CheckinAggregateStatus }) {
  const { t } = useI18n();

  const map = {
    pending: {
      label: t("checkinBadge.pending"),
      tooltip: t("checkinBadge.tooltip.pending"),
      variant: "secondary" as const,
      icon: Clock,
    },
    in_review: {
      label: t("checkinBadge.inReview"),
      tooltip: t("checkinBadge.tooltip.inReview"),
      variant: "warning" as const,
      icon: ScanLine,
    },
    complete: {
      label: t("checkinBadge.complete"),
      tooltip: t("checkinBadge.tooltip.complete"),
      variant: "success" as const,
      icon: CheckCircle2,
    },
  };

  const { label, tooltip, variant, icon: Icon } = map[status];

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant={variant} className="gap-1 cursor-help">
            <Icon size={12} aria-hidden="true" />
            {label}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <p className="max-w-[240px] text-sm">{tooltip}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
