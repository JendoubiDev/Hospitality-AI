"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  Copy,
  Send,
  Edit,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { CompileSelfModal } from "./CompileSelfModal";

interface Props {
  bookingId: string;
  token: string;
  guest: {
    id: string;
    name: string;
    state: string;
    link: string | null;
    openedAt: string | null;
    faceScore: number | null;
    livenessScore: number | null;
  };
  onAfterSubmit: () => void;
}

const DONE = new Set(["self_done", "manual_done", "minor_done"]);
const PENDING = new Set(["link_sent", "opened", "pending"]);

export function CompanionCard({
  bookingId,
  token,
  guest,
  onAfterSubmit,
}: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  const isDone = DONE.has(guest.state);
  const isPending = PENDING.has(guest.state);

  async function copy() {
    if (!guest.link) return;
    await navigator.clipboard.writeText(guest.link);
    toast.success(t("guests.fill.savedToast"));
  }

  function whatsapp() {
    if (!guest.link) return;
    const text = t("guests.linkShareText")
      .replace("{propertyName}", "this stay")
      .replace("{link}", guest.link);
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  async function resend() {
    const res = await fetch(
      `/api/stay/${bookingId}/guests/${guest.id}/resend?token=${encodeURIComponent(token)}`,
      { method: "POST" },
    );
    if (!res.ok) {
      toast.error(t("guests.fill.errorToast"));
      return;
    }
    toast.success(t("guests.fill.savedToast"));
    onAfterSubmit();
  }

  return (
    <>
      <Card
        className={
          isDone
            ? "border-emerald-200 bg-emerald-50"
            : "border-amber-200 bg-amber-50"
        }
      >
        <CardContent className="py-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <strong className="text-foreground">{guest.name}</strong>
              <div className="text-xs text-muted-foreground">
                {t("guests.card.adult")}
              </div>
            </div>
            <Badge variant={isDone ? "default" : "secondary"}>
              {isDone ? <CheckCircle2 size={12} /> : <Clock size={12} />}
              {isDone ? t("guests.badge.verified") : t("guests.badge.toDo")}
            </Badge>
          </div>
          {isPending && guest.openedAt && (
            <div className="text-xs text-amber-700">Aperto · in corso</div>
          )}
          {isDone && (
            <div className="text-xs text-emerald-700">
              {guest.faceScore !== null
                ? `Face ${Math.round(guest.faceScore * 100)}%`
                : "Compilato manualmente"}
            </div>
          )}
          {isPending && (
            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                size="sm"
                onClick={whatsapp}
                className="bg-green-600 hover:bg-green-700"
              >
                <MessageCircle size={12} /> {t("guests.action.whatsapp")}
              </Button>
              <Button size="sm" variant="outline" onClick={copy}>
                <Copy size={12} /> {t("guests.action.copyLink")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpen(true)}
              >
                <Edit size={12} /> {t("guests.action.compileSelf")}
              </Button>
              <Button size="sm" variant="ghost" onClick={resend}>
                <Send size={12} /> {t("guests.action.resendLink")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      {open && (
        <CompileSelfModal
          bookingId={bookingId}
          token={token}
          guest={guest}
          isMinor={false}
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
