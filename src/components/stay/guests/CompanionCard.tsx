"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CheckCircle2,
  Clock,
  Share2,
  Edit,
  MoreHorizontal,
  Copy,
  RefreshCw,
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
  /** Used to template the WhatsApp / share message. */
  propertyName: string | null;
  tt: Tt;
  onAfterSubmit: () => void;
}

const COMPILE_SELF_SOURCE = "?source=booker";

const DONE = new Set(["self_done", "manual_done", "minor_done"]);
const PENDING = new Set(["link_sent", "opened", "pending"]);

function initials(name: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || "?";
}

export function CompanionCard({
  bookingId,
  token,
  guest,
  propertyName,
  tt,
  onAfterSubmit,
}: Props) {
  const isDone = DONE.has(guest.state);
  const isPending = PENDING.has(guest.state);

  function buildShareText(): string {
    if (!guest.link) return "";
    return tt("guests.linkShareText")
      .replace("{propertyName}", propertyName ?? "this stay")
      .replace("{link}", guest.link);
  }

  async function share() {
    if (!guest.link) return;
    const text = buildShareText();
    const title = tt("guests.shareTitle");
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url: guest.link });
        return;
      } catch (err) {
        if ((err as { name?: string }).name === "AbortError") return;
        // Fall through to clipboard on any other share failure.
      }
    }
    await navigator.clipboard.writeText(guest.link);
    toast.success(tt("guests.fill.savedToast"));
  }

  async function copyLink() {
    if (!guest.link) return;
    await navigator.clipboard.writeText(guest.link);
    toast.success(tt("guests.fill.savedToast"));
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
    <Card
      className={
        isDone
          ? "border-success-foreground/20 bg-success/40"
          : "border-warning-foreground/20 bg-warning/40"
      }
    >
      <CardContent className="space-y-3">
        {/* Identity row: avatar + name/sub + status badge */}
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 shrink-0">
            <AvatarFallback className="bg-foreground/10 text-sm font-semibold text-foreground">
              {initials(guest.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-foreground">{guest.name}</p>
            <p className="text-sm text-muted-foreground">
              {tt("guests.card.adult")}
              {isPending && guest.openedAt && (
                <>
                  {" · "}
                  <span className="text-warning-foreground">
                    {tt("guests.badge.opened")}
                  </span>
                </>
              )}
              {isDone && guest.faceScore !== null && (
                <>
                  {" · Face "}
                  {Math.round(guest.faceScore * 100)}%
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

        {/* Action row: one primary CTA + overflow */}
        <div className="flex items-center justify-end gap-2">
          {isDone && guest.link && (
            <Button size="sm" variant="outline" asChild>
              <a href={`${guest.link}${COMPILE_SELF_SOURCE}`}>
                <Edit size={14} /> {tt("guests.action.editMine")}
              </a>
            </Button>
          )}
          {isPending && (
            <Button
              size="icon"
              onClick={share}
              disabled={!guest.link}
              className="h-9 w-9 rounded-full"
              aria-label={tt("guests.action.share")}
            >
              <Share2 size={16} />
            </Button>
          )}
          {(isPending || (isDone && guest.link)) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-9 w-9 p-0"
                  aria-label={tt("guests.action.more")}
                >
                  <MoreHorizontal size={16} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {isPending && guest.link && (
                  <DropdownMenuItem asChild>
                    <a href={`${guest.link}${COMPILE_SELF_SOURCE}`}>
                      <Edit size={14} /> {tt("guests.action.compileSelf")}
                    </a>
                  </DropdownMenuItem>
                )}
                {guest.link && (
                  <DropdownMenuItem onClick={copyLink}>
                    <Copy size={14} /> {tt("guests.action.copyLink")}
                  </DropdownMenuItem>
                )}
                {isPending && (
                  <DropdownMenuItem onClick={resend}>
                    <RefreshCw size={14} /> {tt("guests.action.regenerateLink")}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
