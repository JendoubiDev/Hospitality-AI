"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

/**
 * Booker identity card on the booking detail page. Name + contacts +
 * inline returning-guest pill. Avatar dropped — the manifest section
 * below shows the booker again with his initials, no need for two
 * avatars on the same screen.
 */
export function BookingIdentityCard({ guest }: Props) {
  const { t } = useI18n();
  return (
    <Card>
      <CardContent className="space-y-1">
        <div className="flex items-center flex-wrap gap-2">
          <p className="truncate font-semibold text-foreground">{guest.name}</p>
          {(guest.visits_count ?? 0) > 1 && (
            <Badge variant="outline" className="text-xs shrink-0">
              {t("bookingDetail.returningGuestNth").replace("{n}", String(guest.visits_count))}
            </Badge>
          )}
        </div>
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
      </CardContent>
    </Card>
  );
}
