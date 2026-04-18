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
    <Card density="compact" className={cn("overflow-hidden", className)}>
      <CardContent>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </span>
          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            {icon}
          </div>
        </div>
        <div className="text-3xl font-extrabold text-foreground tracking-tight">{value}</div>
        {subtitle && <div className="text-sm text-muted-foreground mt-1">{subtitle}</div>}
      </CardContent>
    </Card>
  );
}
