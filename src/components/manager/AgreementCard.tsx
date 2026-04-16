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
  const { t } = useI18n();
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
        toast.success("Agreement generated");
      } else {
        toast.error(data.error || "Failed to generate");
      }
    } catch {
      toast.error("Failed to generate agreement");
    }
    setGenerating(false);
  };

  if (loading) return null;

  if (!agreement) {
    return (
      <Card>
        <CardContent className="p-5 space-y-3">
          <div className="flex items-start gap-3">
            <FileText size={20} className="text-muted-foreground shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-foreground">Rental Agreement</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Not yet generated — will be created automatically after payment.
              </p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={generate} disabled={generating}>
            <FileText size={14} />
            {generating ? "Generating..." : "Generate manually"}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const statusConfig = {
    pending: { label: "Pending", variant: "secondary" as const, icon: Clock },
    accepted: { label: "Accepted", variant: "default" as const, icon: Check },
    expired: { label: "Expired", variant: "destructive" as const, icon: Clock },
  };

  const status = statusConfig[agreement.status];
  const StatusIcon = status.icon;

  return (
    <Card>
      <CardContent className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileText size={20} className="text-primary" />
            <div>
              <p className="text-sm font-medium text-foreground">Rental Agreement</p>
              <p className="text-xs text-muted-foreground">
                Generated {new Date(agreement.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
              </p>
            </div>
          </div>
          <Badge variant={status.variant} className="flex items-center gap-1">
            <StatusIcon size={12} />
            {status.label}
          </Badge>
        </div>

        {agreement.status === "accepted" && agreement.accepted_at && (
          <div className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-3 space-y-1">
            <p>Accepted: {new Date(agreement.accepted_at).toLocaleString("en-GB")}</p>
            {agreement.accepted_method && <p>Method: {agreement.accepted_method}</p>}
            {agreement.accepted_ip && <p>IP: {agreement.accepted_ip}</p>}
          </div>
        )}

        <div className="flex gap-2">
          {agreement.pdf_url && (
            <Button size="sm" variant="outline" asChild>
              <a href={`/api/agreements/download?bookingId=${bookingId}`} target="_blank" rel="noopener noreferrer">
                <Download size={14} />
                Download PDF
              </a>
            </Button>
          )}
          {agreement.status === "pending" && (
            <Button size="sm" variant="outline" disabled>
              <Send size={14} />
              Resend
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
