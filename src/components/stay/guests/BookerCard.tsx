"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

interface Props {
  bookingId: string;
  token: string;
  guest: {
    id: string;
    name: string;
    state: string;
    faceScore: number | null;
    livenessScore: number | null;
  };
}

export function BookerCard({ bookingId, token, guest }: Props) {
  const { t } = useI18n();
  return (
    <Card className="border-emerald-200 bg-emerald-50">
      <CardContent className="py-4 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <strong className="text-foreground">{guest.name}</strong>
            <div className="text-xs text-emerald-700">
              {t("guests.card.you")}
            </div>
          </div>
          <Badge>
            <CheckCircle2 size={12} />
            {t("guests.badge.verified")}
          </Badge>
        </div>
        {guest.faceScore !== null && (
          <div className="text-xs text-emerald-700 border-t border-emerald-200 pt-2">
            Face {Math.round(guest.faceScore * 100)}%
            {guest.livenessScore !== null
              ? ` · Liveness ${Math.round(guest.livenessScore * 100)}%`
              : ""}
          </div>
        )}
        <div className="flex gap-2">
          <Button size="sm" variant="outline" asChild>
            <a
              href={`/stay/${bookingId}/check-in?token=${encodeURIComponent(token)}`}
            >
              {t("guests.action.editMine")}
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
