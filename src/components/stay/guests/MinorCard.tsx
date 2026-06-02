"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { CompileSelfModal } from "./CompileSelfModal";

interface Props {
  bookingId: string;
  token: string;
  guest: {
    id: string;
    name: string;
    state: string;
  };
  onAfterSubmit: () => void;
}

const DONE = new Set(["minor_done"]);

export function MinorCard({ bookingId, token, guest, onAfterSubmit }: Props) {
  const { t } = useI18n();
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
                {t("guests.card.minor")}
              </div>
            </div>
            <Badge variant={isDone ? "default" : "secondary"}>
              {isDone
                ? t("guests.badge.verified")
                : t("guests.badge.toFillByGuardian")}
            </Badge>
          </div>
          {!isDone && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Edit size={12} /> {t("guests.action.fillNow")}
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
