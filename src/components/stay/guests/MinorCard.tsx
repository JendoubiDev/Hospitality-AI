"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit } from "lucide-react";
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
            ? "border-emerald-200 bg-emerald-50"
            : "border-blue-200 bg-blue-50"
        }
      >
        <CardContent className="py-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <strong className="text-foreground">{guest.name}</strong>
              <div className="text-xs text-muted-foreground">
                {tt("guests.card.minor")}
              </div>
            </div>
            <Badge variant={isDone ? "default" : "secondary"}>
              {isDone
                ? tt("guests.badge.verified")
                : tt("guests.badge.toFillByGuardian")}
            </Badge>
          </div>
          {!isDone && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Edit size={12} /> {tt("guests.action.fillNow")}
            </Button>
          )}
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
