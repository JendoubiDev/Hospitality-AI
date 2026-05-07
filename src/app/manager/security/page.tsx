import "server-only";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { ShieldCheck, ShieldAlert, ShieldX, CheckCircle2, XCircle, AlertCircle, MinusCircle } from "lucide-react";
import { PageHeader } from "@/components/manager/PageHeader";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isInternalEmail } from "@/lib/security/internal-access";
import type { Severity, FindingStatus, CheckStatus } from "./security-data";

function severityVariant(s: Severity): "destructive" | "default" | "secondary" | "outline" {
  if (s === "critical" || s === "high") return "destructive";
  if (s === "medium") return "default";
  return "secondary";
}

function statusVariant(s: FindingStatus): "default" | "secondary" | "outline" | "destructive" {
  if (s === "fixed") return "default";
  if (s === "mitigated") return "secondary";
  if (s === "accepted") return "outline";
  return "destructive";
}

function checkIcon(s: CheckStatus) {
  if (s === "pass") return <CheckCircle2 size={15} className="text-success-foreground shrink-0" />;
  if (s === "fail") return <XCircle size={15} className="text-destructive shrink-0" />;
  if (s === "partial") return <AlertCircle size={15} className="text-amber-500 shrink-0" />;
  return <MinusCircle size={15} className="text-muted-foreground shrink-0" />;
}

export default async function SecurityPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!isInternalEmail(user?.email)) {
    redirect("/manager/home");
  }

  const {
    FINDINGS,
    CHECKLIST,
    AUDIT_DATE,
    AUDIT_VERSION,
    computeScore,
    countBySeverity,
    countByStatus,
  } = await import("./security-data");

  const score = computeScore();
  const bySeverity = countBySeverity();
  const byStatus = countByStatus();
  const categories = Array.from(new Set(CHECKLIST.map((c) => c.category)));
  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <PageHeader
        icon={ShieldCheck}
        title="Security Dashboard"
        subtitle={`${AUDIT_VERSION} · Last audit: ${AUDIT_DATE}`}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="sm:col-span-2 lg:col-span-1">
          <CardContent className="pt-6 flex flex-col items-center gap-2">
            {score >= 80 ? <ShieldCheck size={32} className="text-success-foreground" /> : score >= 60 ? <ShieldAlert size={32} className="text-amber-500" /> : <ShieldX size={32} className="text-destructive" />}
            <span className="text-4xl font-bold">{score}</span>
            <span className="text-sm text-muted-foreground">Security Score / 100</span>
            <Progress value={score} className="w-full mt-1" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Findings by Severity</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {(["critical","high","medium","low","info"] as Severity[]).map((s) => (
              <div key={s} className="flex justify-between">
                <Badge variant={severityVariant(s)} className="capitalize text-xs">{s}</Badge>
                <span className="font-medium">{bySeverity[s]}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Findings by Status</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {(["fixed","mitigated","accepted","open"] as FindingStatus[]).map((s) => (
              <div key={s} className="flex justify-between">
                <Badge variant={statusVariant(s)} className="capitalize text-xs">{s}</Badge>
                <span className="font-medium">{byStatus[s]}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Checklist</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {(["pass","partial","fail"] as CheckStatus[]).map((s) => {
              const count = CHECKLIST.filter((c) => c.status === s).length;
              return (
                <div key={s} className="flex items-center justify-between gap-2">
                  {checkIcon(s)}<span className="capitalize flex-1">{s}</span><span className="font-medium">{count}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
      {byStatus.open > 0 && (
        <Alert variant="destructive">
          <ShieldAlert size={16} />
          <AlertDescription>{byStatus.open} open finding{byStatus.open > 1 ? "s" : ""} require attention before production launch.</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader><CardTitle>All Findings ({FINDINGS.length})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="pb-2 pr-3 font-medium">ID</th>
                <th className="pb-2 pr-3 font-medium">Severity</th>
                <th className="pb-2 pr-3 font-medium">Finding</th>
                <th className="pb-2 pr-3 font-medium">Location</th>
                <th className="pb-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {FINDINGS.map((f) => (
                <tr key={f.id} className="border-b last:border-0">
                  <td className="py-2 pr-3 font-mono text-xs text-muted-foreground">{f.id}</td>
                  <td className="py-2 pr-3"><Badge variant={severityVariant(f.severity)} className="capitalize text-xs">{f.severity}</Badge></td>
                  <td className="py-2 pr-3">
                    <span className="font-medium">{f.title}</span>
                    <p className="text-xs text-muted-foreground mt-0.5">{f.description}</p>
                  </td>
                  <td className="py-2 pr-3 font-mono text-xs text-muted-foreground max-w-[180px] truncate">{f.location}</td>
                  <td className="py-2"><Badge variant={statusVariant(f.status)} className="capitalize text-xs">{f.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Security Checklist</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          {categories.map((cat) => {
            const items = CHECKLIST.filter((c) => c.category === cat);
            return (
              <div key={cat}>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">{cat}</p>
                <div className="space-y-1.5">
                  {items.map((item) => (
                    <div key={item.id} className="flex items-start gap-2">
                      {checkIcon(item.status)}
                      <span className="text-sm flex-1">{item.label}</span>
                      {item.note && <span className="text-xs text-muted-foreground italic">{item.note}</span>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
