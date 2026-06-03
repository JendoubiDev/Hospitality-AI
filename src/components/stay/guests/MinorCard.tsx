"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CheckCircle2, Clock, Edit } from "lucide-react";
import type { t as translate } from "@/lib/i18n/translations";
import { CompileSelfModal } from "./CompileSelfModal";

type Tt = (key: Parameters<typeof translate>[0]) => string;

interface Props {
  bookingId: string;
  token: string;
  guest: {
    id: string;
    name: string;
    state: string;
    firstName?: string | null;
    lastName?: string | null;
    birthDate?: string | null;
    nationality?: string | null;
    sex?: string | null;
  };
  tt: Tt;
  onAfterSubmit: () => void;
}

const DONE = new Set(["minor_done"]);

function initials(name: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

export function MinorCard({ bookingId, token, guest, tt, onAfterSubmit }: Props) {
  const [open, setOpen] = useState(false);
  const isDone = DONE.has(guest.state);

  return (
    <>
      <Card
        className={
          isDone
            ? "border-success-foreground/20 bg-success/40"
            : "border-info-foreground/20 bg-info/40"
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
                {tt("guests.card.minor")}
              </p>
            </div>
            <Badge
              variant={isDone ? "success" : "info"}
              className="gap-1.5 shrink-0"
            >
              {isDone ? <CheckCircle2 size={14} /> : <Clock size={14} />}
              {isDone
                ? tt("guests.badge.verified")
                : tt("guests.badge.toFillByGuardian")}
            </Badge>
          </div>

          <div className="flex justify-end">
            <Button
              size="sm"
              variant={isDone ? "outline" : "default"}
              onClick={() => setOpen(true)}
            >
              <Edit size={14} />
              {isDone ? tt("guests.action.editMine") : tt("guests.action.fillNow")}
            </Button>
          </div>
        </CardContent>
      </Card>
      {open && (
        <CompileSelfModal
          bookingId={bookingId}
          token={token}
          guest={guest}
          isMinor
          tt={tt}
          onClose={() => setOpen(false)}
          onSubmitted={() => {
            setOpen(false);
            onAfterSubmit();
          }}
        />
      )}
    </>
  );
}
