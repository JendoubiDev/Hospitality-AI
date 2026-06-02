"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2 } from "lucide-react";
import type { t as translate } from "@/lib/i18n/translations";

type Tt = (key: Parameters<typeof translate>[0]) => string;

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
  tt: Tt;
}

export function BookerCard({ bookingId, token, guest, tt }: Props) {
  return (
    <Card className="border-success-foreground/20 bg-success/40">
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <strong className="text-foreground">{guest.name}</strong>
            <div className="text-xs text-muted-foreground">
              {tt("guests.card.you")}
            </div>
          </div>
          <Badge variant="success" className="gap-1.5 shrink-0">
            <CheckCircle2 size={12} />
            {tt("guests.badge.verified")}
          </Badge>
        </div>
        {guest.faceScore !== null && (
          <div className="text-xs text-muted-foreground border-t border-success-foreground/20 pt-2">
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
              {tt("guests.action.editMine")}
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
