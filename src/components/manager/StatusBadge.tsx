"use client";

import type { BookingStatus } from "@/lib/supabase/types";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/context";

const variantMap: Record<BookingStatus, "success" | "warning" | "info" | "secondary" | "destructive"> = {
  confirmed: "success",
  pending: "warning",
  "checked-in": "info",
  "checked-out": "secondary",
  cancelled: "destructive",
};

// Maps the kebab-cased DB enum to the camelCase i18n key.
const labelKey: Record<BookingStatus, `bookingStatus.${string}`> = {
  confirmed: "bookingStatus.confirmed",
  pending: "bookingStatus.pending",
  "checked-in": "bookingStatus.checkedIn",
  "checked-out": "bookingStatus.checkedOut",
  cancelled: "bookingStatus.cancelled",
};

export default function StatusBadge({ status }: { status: BookingStatus }) {
  const { t } = useI18n();
  const key = labelKey[status];
  return (
    <Badge variant={variantMap[status]}>
      {/* Fallback to a humanised raw value if the i18n key is missing. */}
      {key ? t(key as Parameters<typeof t>[0]) : status.replace("-", " ")}
    </Badge>
  );
}
