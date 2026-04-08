import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function KpiCard({
  icon,
  label,
  value,
  subtitle,
  className,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  subtitle?: string;
  className?: string;
}) {
  return (
    <Card className={cn("p-4", className)}>
      <CardContent className="p-0 space-y-1">
        <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-wide">
          <span>{icon}</span>
          {label}
        </div>
        <div className="text-2xl font-bold text-card-foreground">{value}</div>
        {subtitle && <div className="text-xs text-muted-foreground">{subtitle}</div>}
      </CardContent>
    </Card>
  );
}
