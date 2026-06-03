"use client";

import { type ReactNode } from "react";
import StatusBadge from "@/components/manager/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/context";

type BookingStatus = "pending" | "confirmed" | "checked-in" | "checked-out" | "cancelled";

interface PrimaryAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  icon?: ReactNode;
}

interface OverflowAction {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  destructive?: boolean;
}

interface Props {
  bookingRef: string;
  status: BookingStatus;
  primaryAction: PrimaryAction | null;
  overflow: OverflowAction[];
}

/**
 * Sticky 2-row header. Row 1 = "PRENOTAZIONE" + ref + status badge.
 * Row 2 (conditional) = primary CTA flex-1 + ⋯ icon button with
 * overflow menu. Stays visible while the rest of the page scrolls.
 */
export function BookingStickyHeader({
  bookingRef,
  status,
  primaryAction,
  overflow,
}: Props) {
  const { t } = useI18n();
  const showRow2 = !!primaryAction || overflow.length > 0;

  return (
    <div className="sticky top-0 z-30">
      <Card>
        <CardContent>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-xs uppercase tracking-wider font-medium text-muted-foreground">
                {t("bookingDetail.booking")}
              </div>
              <div className="text-sm font-bold text-foreground truncate">
                #{bookingRef}
              </div>
            </div>
            <StatusBadge status={status} />
          </div>
          {showRow2 && (
            <div className="flex items-center gap-2 mt-3">
              {primaryAction && (
                <Button
                  onClick={primaryAction.onClick}
                  disabled={primaryAction.disabled}
                  className="flex-1"
                >
                  {primaryAction.icon}
                  {primaryAction.label}
                </Button>
              )}
              {overflow.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-10 w-10 p-0 shrink-0"
                      aria-label={t("bookingDetail.openOverflowAria")}
                    >
                      <MoreHorizontal size={18} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {overflow.map((item) => (
                      <DropdownMenuItem
                        key={item.label}
                        onClick={item.onClick}
                        className={item.destructive ? "text-destructive" : ""}
                      >
                        {item.icon}
                        {item.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
