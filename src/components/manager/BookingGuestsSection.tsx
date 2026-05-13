"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { CheckCircle2, Send, Clock, AlertTriangle, UserCheck, Users, Download } from "lucide-react";
import { toast } from "sonner";

interface BookingGuestRow {
  id: string;
  full_name: string;
  birth_date: string;
  nationality: string;
  is_minor: boolean;
  parent_guest_id: string | null;
  email: string | null;
  document_id: string | null;
  ai_verification_status:
    | "pending"
    | "verified"
    | "rejected"
    | "manual_review"
    | "manual_uploaded";
  consent_given_at: string | null;
  reminder_t3_sent_at: string | null;
  reminder_t1_sent_at: string | null;
  reminder_d0_sent_at: string | null;
  created_at: string;
}

/**
 * Per-booking guest manifest panel for the manager booking detail.
 * Renders one row per guest with status pill + resend / mark-manual
 * actions for adults. Minors show as anagraphic-only (no actions).
 *
 * Fetches lazily on mount via /api/manager/bookings/[id]/guests so we
 * don't bloat the initial booking detail render — the panel is a
 * compliance helper, not the primary dashboard surface.
 */
export function BookingGuestsSection({ bookingId }: { bookingId: string }) {
  const [guests, setGuests] = useState<BookingGuestRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionInFlight, setActionInFlight] = useState<string | null>(null);

  const fetchManifest = useCallback(() => {
    setLoading(true);
    fetch(`/api/manager/bookings/${encodeURIComponent(bookingId)}/guests`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || "Failed");
        setGuests(json.guests as BookingGuestRow[]);
      })
      .catch(() => setGuests([]))
      .finally(() => setLoading(false));
  }, [bookingId]);

  useEffect(() => {
    fetchManifest();
  }, [fetchManifest]);

  const handleResend = async (guestId: string) => {
    setActionInFlight(`resend-${guestId}`);
    try {
      const res = await fetch(
        `/api/manager/bookings/${encodeURIComponent(bookingId)}/guests/${encodeURIComponent(guestId)}/resend`,
        { method: "POST" },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      toast.success("Upload link resent");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to resend");
    } finally {
      setActionInFlight(null);
    }
  };

  const handleMarkManual = async (guestId: string) => {
    setActionInFlight(`manual-${guestId}`);
    try {
      const res = await fetch(
        `/api/manager/bookings/${encodeURIComponent(bookingId)}/guests/${encodeURIComponent(guestId)}/mark-manual`,
        { method: "POST" },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      toast.success("Marked as captured manually");
      fetchManifest();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setActionInFlight(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner /> Loading manifest…
      </div>
    );
  }

  // Empty manifest (legacy booking pre-#195 or single-person stay) —
  // render nothing. The booker's verification still shows above this
  // panel via the existing verificationStatus block.
  if (!guests || guests.length === 0) return null;

  const verifiedCount = guests.filter(
    (g) =>
      g.is_minor ||
      g.ai_verification_status === "verified" ||
      g.ai_verification_status === "manual_uploaded",
  ).length;
  const total = guests.length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Users size={16} className="text-muted-foreground" />
          <span className="text-sm uppercase tracking-wider font-medium text-muted-foreground">
            Guest manifest
          </span>
          <Badge variant={verifiedCount === total ? "success" : "secondary"}>
            {verifiedCount}/{total}
          </Badge>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a
            href={`/api/manager/bookings/${encodeURIComponent(bookingId)}/alloggiati-export`}
            download
          >
            <Download size={12} />
            Export Alloggiati Web
          </a>
        </Button>
      </div>

      <div className="space-y-2">
        {guests.map((g) => (
          <Card key={g.id} className="bg-muted/30 shadow-none">
            <CardContent className="space-y-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-foreground">{g.full_name}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {new Date(g.birth_date).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                    {" · "}
                    {g.nationality}
                    {g.is_minor && " · minor"}
                  </div>
                </div>
                <StatusBadge status={g.ai_verification_status} isMinor={g.is_minor} />
              </div>

              {!g.is_minor && (
                <div className="flex items-center gap-2 flex-wrap">
                  {(g.ai_verification_status === "pending" ||
                    g.ai_verification_status === "rejected") && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={actionInFlight === `resend-${g.id}`}
                      onClick={() => handleResend(g.id)}
                    >
                      <Send size={12} />
                      {actionInFlight === `resend-${g.id}` ? "Sending…" : "Resend link"}
                    </Button>
                  )}
                  {g.ai_verification_status !== "verified" &&
                    g.ai_verification_status !== "manual_uploaded" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={actionInFlight === `manual-${g.id}`}
                        onClick={() => handleMarkManual(g.id)}
                      >
                        <UserCheck size={12} />
                        Captured at check-in
                      </Button>
                    )}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Separator />
    </div>
  );
}

function StatusBadge({
  status,
  isMinor,
}: {
  status: BookingGuestRow["ai_verification_status"];
  isMinor: boolean;
}) {
  // Minors don't have a document — they're complete by anagraphic-only
  // registration. Render a neutral "manifest only" pill.
  if (isMinor) {
    return (
      <Badge variant="secondary" className="text-xs">
        Manifest only
      </Badge>
    );
  }

  switch (status) {
    case "verified":
      return (
        <Badge variant="success" className="text-xs">
          <CheckCircle2 size={10} className="mr-1" />
          Verified
        </Badge>
      );
    case "manual_uploaded":
      return (
        <Badge variant="success" className="text-xs">
          <UserCheck size={10} className="mr-1" />
          Captured
        </Badge>
      );
    case "manual_review":
      return (
        <Badge variant="warning" className="text-xs">
          <AlertTriangle size={10} className="mr-1" />
          Review needed
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="destructive" className="text-xs">
          <AlertTriangle size={10} className="mr-1" />
          Rejected
        </Badge>
      );
    case "pending":
    default:
      return (
        <Badge variant="secondary" className="text-xs">
          <Clock size={10} className="mr-1" />
          Awaiting upload
        </Badge>
      );
  }
}
