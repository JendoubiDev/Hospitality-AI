"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Edit } from "lucide-react";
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
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <strong className="text-foreground">{guest.name}</strong>
              <div className="text-sm text-muted-foreground">
                {tt("guests.card.minor")}
              </div>
            </div>
            <Badge
              variant={isDone ? "success" : "info"}
              className="gap-1.5 shrink-0"
            >
              {isDone ? <CheckCircle2 size={12} /> : null}
              {isDone
                ? tt("guests.badge.verified")
                : tt("guests.badge.toFillByGuardian")}
            </Badge>
          </div>
          <Button size="sm" variant={isDone ? "outline" : "default"} onClick={() => setOpen(true)}>
            <Edit size={12} />
            {isDone ? tt("guests.action.editMine") : tt("guests.action.fillNow")}
          </Button>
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
