"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CheckCircle2, Clock, Edit } from "lucide-react";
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

const DONE = new Set(["self_done", "manual_done", "minor_done"]);

function initials(name: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

export function BookerCard({ bookingId, token, guest, tt }: Props) {
  const isDone = DONE.has(guest.state);

  return (
    <Card
      className={
        isDone
          ? "border-success-foreground/20 bg-success/40"
          : "border-warning-foreground/20 bg-warning/40"
      }
    >
      <CardContent className="space-y-3">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 shrink-0">
            <AvatarFallback className="bg-foreground/10 text-sm font-semibold text-foreground">
              {initials(guest.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-foreground">{guest.name}</p>
            <p className="text-sm text-muted-foreground">
              {tt("guests.card.you")}
              {isDone && guest.faceScore !== null && (
                <>
                  {" · Face "}
                  {Math.round(guest.faceScore * 100)}%
                  {guest.livenessScore !== null && (
                    <>
                      {" · Liveness "}
                      {Math.round(guest.livenessScore * 100)}%
                    </>
                  )}
                </>
              )}
            </p>
          </div>
          <Badge
            variant={isDone ? "success" : "warning"}
            className="gap-1.5 shrink-0"
          >
            {isDone ? <CheckCircle2 size={14} /> : <Clock size={14} />}
            {isDone ? tt("guests.badge.verified") : tt("guests.badge.toDo")}
          </Badge>
        </div>

        <div className="flex justify-end">
          <Button size="sm" variant="outline" asChild>
            <a href={`/stay/${bookingId}/check-in?token=${encodeURIComponent(token)}`}>
              <Edit size={14} /> {tt("guests.action.editMine")}
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
