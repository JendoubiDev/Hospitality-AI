"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import { Loader2, Download } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { formatMoney, normalizeCurrency } from "@/lib/currency";

// ── types ─────────────────────────────────────────────────────────────────────

type Authority = "alloggiati_web" | "ros1000" | "manual_override";

interface ComplianceSubmission {
  authority: Authority;
  success: boolean;
  submission_ref: string | null;
  error_message: string | null;
  created_at: string;
}

interface ComplianceResponse {
  submissions: ComplianceSubmission[];
  pending: boolean;
  compliance_mode?: "auto" | "manual";
  // Country-adaptive fields (spec 2026-06-06): CH properties get the
  // Meldewesen variant instead of the Italian authorities.
  country?: string | null;
  canton?: string | null;
  currency?: string | null;
  city_tax_amount?: number | null;
  city_tax_collect?: "online" | "onsite" | null;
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
 * CompliancePanel — per-authority compliance status for the manager booking
 * detail, with a manual override action for stuck submissions.
 *
 * Fetches compliance_submissions rows for the booking and renders one
 * status badge per authority (latest row per authority wins).
 *
 * When `pending` is true (at least one required authority has no success row),
 * a "Rilascia manualmente" button is rendered. Clicking it opens a confirmation
 * dialog that requires a reason before calling POST /release-access.
 */
export function CompliancePanel({
  bookingId,
  manifestComplete,
}: CompliancePanelProps) {
  const { t } = useI18n();
  const [submissions, setSubmissions] = useState<ComplianceSubmission[] | null>(null);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [complianceMode, setComplianceMode] = useState<"auto" | "manual">("auto");
  // CH (Meldewesen) variant metadata — null until loaded.
  const [meta, setMeta] = useState<Pick<ComplianceResponse, "country" | "canton" | "currency" | "city_tax_amount" | "city_tax_collect">>({});

  // Override dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [overriding, setOverriding] = useState(false);

  // Dry-run test state
  const [testing, setTesting] = useState(false);

  const fetchCompliance = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/manager/bookings/${encodeURIComponent(bookingId)}/compliance`)
      .then(async (r) => {
        if (cancelled) return;
        if (!r.ok) { setSubmissions([]); setPending(false); return; }
        const json: ComplianceResponse = await r.json();
        setSubmissions(json.submissions);
        setPending(json.pending ?? false);
        setComplianceMode(json.compliance_mode === "manual" ? "manual" : "auto");
        setMeta({
          country: json.country ?? null,
          canton: json.canton ?? null,
          currency: json.currency ?? null,
          city_tax_amount: json.city_tax_amount ?? null,
          city_tax_collect: json.city_tax_collect ?? null,
        });
      })
      .catch(() => { if (!cancelled) { setSubmissions([]); setPending(false); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [bookingId]);

  useEffect(() => {
    return fetchCompliance();
  }, [fetchCompliance]);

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

  // CH properties use the Meldewesen variant: no Italian authorities, no
  // dry-run (there is no cantonal API), assisted Meldeschein PDF instead.
  const isSwiss = meta.country === "CH";
  const cityTaxAmount = Number(meta.city_tax_amount);

  async function handleDryRun() {
    setTesting(true);
    try {
      const res = await fetch(
        `/api/manager/bookings/${encodeURIComponent(bookingId)}/compliance-test`,
        { method: "POST" },
      );
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        rowErrors?: string[];
        error?: string;
      };
      if (!res.ok) {
        toast.error(body.error ?? "Errore durante la prova di invio");
        return;
      }
      if (body.ok) {
        toast.success("Validazione OK — nessun errore");
      } else {
        const errors = body.rowErrors ?? [];
        const message = body.error ?? (errors.length > 0 ? errors.join(" · ") : "Errori di validazione");
        toast.error(message);
      }
    } catch {
      toast.error("Errore di rete durante la prova di invio");
    } finally {
      setTesting(false);
    }
  }

  async function handleOverride() {
    setOverriding(true);
    try {
      const res = await fetch(
        `/api/manager/bookings/${encodeURIComponent(bookingId)}/release-access`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason }),
        },
      );
      const body = (await res.json().catch(() => ({}))) as {
        released?: boolean;
        warning?: string;
        error?: string;
      };
      if (!res.ok) {
        toast.error(body.error ?? "Errore durante il rilascio manuale");
        return;
      }
      if (body.warning) {
        toast("Codice non inviato: " + body.warning);
      } else {
        toast.success("Codice rilasciato");
      }
      setDialogOpen(false);
      setReason("");
      fetchCompliance();
    } catch {
      toast.error("Errore di rete durante il rilascio manuale");
    } finally {
      setOverriding(false);
    }
  }

  // Nothing to render until loaded; if no submissions at all and not pending, render nothing.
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

  // Always render the card so the dry-run button is accessible even before
  // any submission has been attempted.
  // (Previously returned null when no entries and not pending.)

  return (
    <>
      <Card>
        <CardContent className="py-3 space-y-3">
          <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
            Stato invio autorità
          </p>
          {entries.length > 0 && (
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
          )}
          {isSwiss && (
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-foreground">{t("meldewesen.title")}</span>
                {meta.canton && (
                  <span className="text-xs text-muted-foreground">Kanton {meta.canton}</span>
                )}
                <Badge variant={manifestComplete ? "success" : "secondary"} className="text-xs">
                  {manifestComplete ? t("compliance.ready") : t("compliance.waitingDocs")}
                </Badge>
              </div>
              {Number.isFinite(cityTaxAmount) && cityTaxAmount > 0 && (
                <p className="text-xs text-muted-foreground">
                  {t("bookingDetail.cityTax")}: <span className="font-medium text-foreground">{formatMoney(cityTaxAmount, normalizeCurrency(meta.currency))}</span>
                  {" · "}
                  {meta.city_tax_collect === "online" ? t("compliance.cityTaxCollected") : t("compliance.cityTaxOnArrival")}
                </p>
              )}
              <Button variant="outline" size="sm" className="w-fit" asChild>
                <a
                  href={`/api/manager/bookings/${encodeURIComponent(bookingId)}/meldeschein-export`}
                  download
                >
                  <Download size={14} className="mr-1.5" />
                  {t("meldewesen.downloadPdf")}
                </a>
              </Button>
            </div>
          )}
          {!isSwiss && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDryRun}
              disabled={testing}
            >
              {testing && <Loader2 size={14} className="animate-spin" />}
              Prova invio (test)
            </Button>
            <span className="text-xs text-muted-foreground">
              Non registra nulla — valida solo i dati.
            </span>
          </div>
          )}
          {!isSwiss && complianceMode === "manual" && (
            <div className="flex flex-col gap-1 pt-1">
              <p className="text-xs text-muted-foreground">
                Registrazione in Questura: <span className="font-medium text-foreground">manuale</span> — Bedly non invia automaticamente.
              </p>
              <Button variant="outline" size="sm" className="w-fit" asChild>
                <a
                  href={`/api/manager/bookings/${encodeURIComponent(bookingId)}/ros1000-export?label=alloggiati`}
                  download
                >
                  Scarica file Alloggiati (.txt)
                </a>
              </Button>
              <span className="text-xs text-muted-foreground">
                Caricalo sul portale Alloggiati Web. Stesso tracciato del file ROS 1000.
              </span>
            </div>
          )}
          {!isSwiss && (
          <div className="flex flex-col gap-1 pt-1">
            <Button variant="outline" size="sm" className="w-fit" asChild>
              <a
                href={`/api/manager/bookings/${encodeURIComponent(bookingId)}/ros1000-export`}
                download
              >
                Scarica file ROS 1000
              </a>
            </Button>
            <span className="text-xs text-muted-foreground">
              Caricalo sul portale della tua regione (login SPID).
            </span>
          </div>
          )}
          {pending && (
            <div className="pt-1">
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setDialogOpen(true)}
              >
                Rilascia manualmente
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <ResponsiveDialog open={dialogOpen} onOpenChange={(open) => {
        if (!overriding) {
          setDialogOpen(open);
          if (!open) setReason("");
        }
      }}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>Rilascio manuale codice accesso</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              Confermi di registrare manualmente questi ospiti presso l&apos;autorità?
              Il codice d&apos;accesso verrà rilasciato.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <div className="px-4 pb-2">
            <Textarea
              placeholder="Motivo del rilascio manuale (obbligatorio)…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              disabled={overriding}
            />
          </div>
          <ResponsiveDialogFooter>
            <Button
              variant="outline"
              onClick={() => { setDialogOpen(false); setReason(""); }}
              disabled={overriding}
            >
              Annulla
            </Button>
            <Button
              variant="destructive"
              onClick={handleOverride}
              disabled={reason.trim().length < 3 || overriding}
            >
              {overriding && <Loader2 size={14} className="animate-spin" />}
              Conferma rilascio
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}
