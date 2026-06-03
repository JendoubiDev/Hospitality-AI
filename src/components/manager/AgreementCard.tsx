"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileText, Download, Send, Check, Clock } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

interface Agreement {
  id: string;
  status: "pending" | "accepted" | "expired";
  pdf_url: string | null;
  accepted_at: string | null;
  accepted_method: string | null;
  accepted_ip: string | null;
  created_at: string;
}

export function AgreementCard({ bookingId }: { bookingId: string }) {
  const { t, locale } = useI18n();
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetch(`/api/agreements?bookingId=${bookingId}`)
      .then((r) => {
        if (r.status === 404) return null;
        return r.json();
      })
      .then((data) => {
        if (data && !data.error) setAgreement(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [bookingId]);

  const generate = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/agreements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      const data = await res.json();
      if (res.ok) {
        setAgreement(data);
        toast.success(t("agreement.generated"));
      } else {
        toast.error(data.error || t("toast.agreementFailed"));
      }
    } catch {
      toast.error(t("toast.agreementFailed"));
    }
    setGenerating(false);
  };

  if (loading) return null;

  if (!agreement) {
    return (
      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3">
            <FileText size={20} className="text-muted-foreground shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-foreground">{t("agreement.title")}</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                {t("agreement.notGenerated")}
              </p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={generate} disabled={generating}>
            <FileText size={14} />
            {generating ? t("agreement.generating") : t("agreement.generateManually")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const statusConfig = {
    pending: { label: t("agreement.pending"), variant: "secondary" as const, icon: Clock },
    accepted: { label: t("agreement.accepted"), variant: "default" as const, icon: Check },
    expired: { label: t("agreement.expired"), variant: "destructive" as const, icon: Clock },
  };

  const status = statusConfig[agreement.status];
  const StatusIcon = status.icon;

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileText size={20} className="text-primary" />
            <div>
              <p className="text-sm font-medium text-foreground">{t("agreement.title")}</p>
              <p className="text-sm text-muted-foreground">
                {/* "Generated <date>" → fully localised. The date format follows
                    the active i18n locale (it-IT → "1 mag 2026", en → "1 May 2026"). */}
                {t("agreement.generatedOn").replace(
                  "{date}",
                  new Date(agreement.created_at).toLocaleDateString(
                    locale === "it" ? "it-IT" : locale === "de" ? "de-DE" : locale === "fr" ? "fr-FR" : "en-GB",
                    { day: "numeric", month: "short", year: "numeric" }
                  )
                )}
              </p>
            </div>
          </div>
          <Badge variant={status.variant} className="flex items-center gap-1">
            <StatusIcon size={12} />
            {status.label}
          </Badge>
        </div>

        {agreement.status === "accepted" && agreement.accepted_at && (
          <div className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3 space-y-1">
            <p>{t("agreement.acceptedAt")}: {new Date(agreement.accepted_at).toLocaleString("en-GB")}</p>
            {agreement.accepted_method && <p>{t("agreement.method")}: {agreement.accepted_method}</p>}
            {agreement.accepted_ip && <p>IP: {agreement.accepted_ip}</p>}
          </div>
        )}

        <div className="flex gap-2">
          {agreement.pdf_url && (
            <Button size="sm" variant="outline" asChild>
              <a href={`/api/agreements/download?bookingId=${bookingId}`} target="_blank" rel="noopener noreferrer">
                <Download size={14} />
                {t("agreement.downloadPdf")}
              </a>
            </Button>
          )}
          {agreement.status === "pending" && (
            <Button size="sm" variant="outline" disabled>
              <Send size={14} />
              {t("agreement.resend")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
