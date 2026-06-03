"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Check } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

interface GuestData {
  name: string;
  email: string;
  phone?: string | null;
  email_verified?: boolean;
  phone_verified?: boolean;
  visits_count?: number;
}

interface Props {
  guest: GuestData;
}

function initials(displayName: string): string {
  if (!displayName) return "?";
  const parts = displayName.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

/**
 * Booker identity card on the booking detail page. Avatar + contacts
 * + returning-guest pill when applicable.
 */
export function BookingIdentityCard({ guest }: Props) {
  const { t } = useI18n();
  return (
    <Card>
      <CardContent className="space-y-2">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 shrink-0">
            <AvatarFallback className="bg-foreground/10 text-sm font-semibold text-foreground">
              {initials(guest.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-foreground">{guest.name}</p>
            <div className="text-sm text-muted-foreground flex items-center gap-1.5 break-all">
              <span>{guest.email}</span>
              {guest.email_verified && (
                <Check
                  size={12}
                  className="shrink-0 text-success-foreground"
                  aria-label={t("bookingDetail.verifiedEmail")}
                />
              )}
            </div>
            {guest.phone && (
              <div className="text-sm text-muted-foreground flex items-center gap-1.5">
                <span>{guest.phone}</span>
                {guest.phone_verified && (
                  <Check
                    size={12}
                    className="shrink-0 text-success-foreground"
                    aria-label={t("bookingDetail.verifiedPhone")}
                  />
                )}
              </div>
            )}
          </div>
        </div>
        {(guest.visits_count ?? 0) > 1 && (
          <div>
            <Badge variant="outline" className="text-xs">
              {t("bookingDetail.returningGuestNth").replace("{n}", String(guest.visits_count))}
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
