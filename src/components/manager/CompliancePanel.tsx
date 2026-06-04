"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";

// ── types ─────────────────────────────────────────────────────────────────────

type Authority = "alloggiati_web" | "ros1000" | "manual_override";

interface ComplianceSubmission {
  authority: Authority;
  success: boolean;
  submission_ref: string | null;
  error_message: string | null;
  created_at: string;
}

interface CompliancePanelProps {
  bookingId: string;
  /** checkinType from the booking — passed through for future action buttons. */
  checkinType?: string | null;
  /** Whether the guest manifest is fully complete — passed through for future gates. */
  manifestComplete?: boolean;
}

// ── authority labels ──────────────────────────────────────────────────────────

const AUTHORITY_LABELS: Record<Authority, string> = {
  alloggiati_web: "Questura (Alloggiati Web)",
  ros1000: "ROS 1000 (Regione Toscana)",
  manual_override: "Registrazione manuale (host)",
};

// ── component ─────────────────────────────────────────────────────────────────

/**
 * CompliancePanel — read-only per-authority compliance status for the
 * manager booking detail.
 *
 * Fetches compliance_submissions rows for the booking and renders one
 * status badge per authority (latest row per authority wins).
 *
 * Action buttons (override, dry-run test) are reserved for a later task —
 * leave the Card footer area empty for now.
 */
export function CompliancePanel({
  bookingId,
}: CompliancePanelProps) {
  const [submissions, setSubmissions] = useState<ComplianceSubmission[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- setLoading(true) is in the same tick as the fetch kick-off, not a cascading update
    setLoading(true);
    fetch(`/api/manager/bookings/${encodeURIComponent(bookingId)}/compliance`)
      .then(async (r) => {
        if (cancelled) return;
        if (!r.ok) { setSubmissions([]); return; }
        const json = await r.json();
        setSubmissions(json.submissions as ComplianceSubmission[]);
      })
      .catch(() => { if (!cancelled) setSubmissions([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [bookingId]);

  // Derive latest submission per authority
  const latestByAuthority = new Map<Authority, ComplianceSubmission>();
  if (submissions) {
    // submissions is ordered DESC by created_at — first occurrence per authority is the latest
    for (const row of submissions) {
      if (!latestByAuthority.has(row.authority)) {
        latestByAuthority.set(row.authority, row);
      }
    }
  }

  const entries = [...latestByAuthority.entries()];

  // Nothing to render until loaded; if no submissions at all, render nothing.
  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
          <Spinner size="sm" />
          Caricamento stato autorità…
        </CardContent>
      </Card>
    );
  }

  if (entries.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardContent className="py-3 space-y-2">
        <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
          Stato invio autorità
        </p>
        <div className="flex flex-wrap gap-2">
          {entries.map(([authority, row]) => {
            const label = AUTHORITY_LABELS[authority] ?? authority;
            if (row.success) {
              return (
                <Badge key={authority} variant="success" className="text-xs">
                  ✅ {label}
                  {row.submission_ref ? ` · prot. ${row.submission_ref}` : ""}
                </Badge>
              );
            }
            return (
              <Badge key={authority} variant="destructive" className="text-xs">
                ❌ {label}
                {row.error_message ? ` · ${row.error_message}` : ""}
              </Badge>
            );
          })}
        </div>
        {/* Reserved area for future action buttons (override, dry-run test) */}
      </CardContent>
    </Card>
  );
}
