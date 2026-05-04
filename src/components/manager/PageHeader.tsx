import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Shared header for every manager page (main, management, analytics,
 * settings). Locks down the icon + title (24px / bold) + optional
 * subtitle (16px / muted-foreground) + optional trailing slot for
 * counters/badges/actions so every section reads the same regardless of
 * who built it. Use this on every page under /manager/* — don't roll
 * your own h1/h2.
 */
export function PageHeader({
  icon: Icon,
  title,
  subtitle,
  trailing,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
}) {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-2.5">
        <Icon size={22} className="text-primary shrink-0" aria-hidden />
        <h1 className="text-2xl font-bold text-foreground leading-tight">{title}</h1>
        {trailing && <div className="ml-1 flex items-center gap-2">{trailing}</div>}
      </div>
      {subtitle && (
        <p className="text-base text-muted-foreground mt-1.5">{subtitle}</p>
      )}
    </div>
  );
}
