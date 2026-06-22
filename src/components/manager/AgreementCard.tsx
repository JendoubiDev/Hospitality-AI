"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, Check } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

interface Agreement {
  id: string;
  status: "pending" | "accepted" | "expired";
  template_snapshot: string | null;
  accepted_at: string | null;
  accepted_method: string | null;
  accepted_ip: string | null;
  created_at: string;
}

export function AgreementCard({ bookingId }: { bookingId: string }) {
  const { t } = useI18n();
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [loading, setLoading] = useState(true);
  const [showText, setShowText] = useState(false);

  useEffect(() => {
    fetch(`/api/agreements?bookingId=${bookingId}`)
      .then((r) => (r.status === 404 ? null : r.json()))
      .then((data) => {
        if (data && !data.error) setAgreement(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [bookingId]);

  // No acceptance row → manual/OTA booking (no widget terms flow). Render nothing.
  if (loading || !agreement || agreement.status !== "accepted") return null;

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileText size={20} className="text-primary" />
            <p className="text-sm font-medium text-foreground">{t("agreement.stayTerms")}</p>
          </div>
          <Badge variant="default" className="flex items-center gap-1">
            <Check size={12} />
            {t("agreement.accepted")}
          </Badge>
        </div>

        <div className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3 space-y-1">
          {agreement.accepted_at && (
            <p>{t("agreement.acceptedAt")}: {new Date(agreement.accepted_at).toLocaleString("en-GB")}</p>
          )}
          {agreement.accepted_ip && <p>IP: {agreement.accepted_ip}</p>}
        </div>

        {agreement.template_snapshot && (
          <>
            <button
              type="button"
              onClick={() => setShowText((s) => !s)}
              className="text-xs text-muted-foreground underline underline-offset-2"
            >
              {t("agreement.viewText")}
            </button>
            {showText && (
              <pre className="whitespace-pre-wrap rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground max-h-64 overflow-auto font-sans">
                {agreement.template_snapshot}
              </pre>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
