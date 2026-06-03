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
import type { t as translate } from "@/lib/i18n/translations";

type Tt = (key: Parameters<typeof translate>[0]) => string;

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
  tt: Tt;
  onAfterSubmit: () => void;
}

const COMPILE_SELF_SOURCE = "?source=booker";

const DONE = new Set(["self_done", "manual_done", "minor_done"]);
const PENDING = new Set(["link_sent", "opened", "pending"]);

export function CompanionCard({
  bookingId,
  token,
  guest,
  tt,
  onAfterSubmit,
}: Props) {

  const isDone = DONE.has(guest.state);
  const isPending = PENDING.has(guest.state);

  async function copy() {
    if (!guest.link) return;
    await navigator.clipboard.writeText(guest.link);
    toast.success(tt("guests.fill.savedToast"));
  }

  function whatsapp() {
    if (!guest.link) return;
    const text = tt("guests.linkShareText")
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
      toast.error(tt("guests.fill.errorToast"));
      return;
    }
    toast.success(tt("guests.fill.savedToast"));
    onAfterSubmit();
  }

  return (
    <>
      <Card
        className={
          isDone
            ? "border-success-foreground/20 bg-success/40"
            : "border-warning-foreground/20 bg-warning/40"
        }
      >
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <strong className="text-foreground">{guest.name}</strong>
              <div className="text-sm text-muted-foreground">
                {tt("guests.card.adult")}
              </div>
            </div>
            <Badge
              variant={isDone ? "success" : "warning"}
              className="gap-1.5 shrink-0"
            >
              {isDone ? <CheckCircle2 size={14} /> : <Clock size={14} />}
              {isDone ? tt("guests.badge.verified") : tt("guests.badge.toDo")}
            </Badge>
          </div>
          {isPending && guest.openedAt && (
            <div className="text-sm text-muted-foreground">
              {tt("guests.badge.opened")} · in corso
            </div>
          )}
          {isDone && guest.faceScore !== null && (
            <div className="text-sm text-muted-foreground">
              Face {Math.round(guest.faceScore * 100)}%
            </div>
          )}
          {isDone && guest.link && (
            <div className="flex gap-2 pt-2">
              <Button size="sm" variant="outline" asChild>
                <a href={`${guest.link}${COMPILE_SELF_SOURCE}`}>
                  <Edit size={12} /> {tt("guests.action.editMine")}
                </a>
              </Button>
            </div>
          )}
          {isPending && (
            <div className="flex flex-wrap gap-2 pt-2">
              <Button size="sm" onClick={whatsapp}>
                <MessageCircle size={12} /> {tt("guests.action.whatsapp")}
              </Button>
              <Button size="sm" variant="outline" onClick={copy}>
                <Copy size={12} /> {tt("guests.action.copyLink")}
              </Button>
              {guest.link && (
                <Button
                  size="sm"
                  variant="outline"
                  asChild
                >
                  {/* Compila io = opens the same companion mini-wizard the
                      guest themselves would use. Doc photo + selfie video +
                      face/liveness AI are all mandatory there, satisfying
                      TULPS Art. 109 even when the booker is filling on
                      behalf of an adult companion physically present. */}
                  <a href={`${guest.link}${COMPILE_SELF_SOURCE}`}>
                    <Edit size={12} /> {tt("guests.action.compileSelf")}
                  </a>
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={resend}>
                <Send size={12} /> {tt("guests.action.resendLink")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
