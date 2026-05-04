import type { LucideIcon } from "lucide-react";

/**
 * Shared header for every page under /manager/settings/*. Locks down the
 * icon + title (24px / bold) + optional subtitle (16px / muted-foreground)
 * pattern so each section reads the same regardless of who built it.
 *
 * Reference design: /manager/settings/visibility ("Get listed on OTAs"
 * with the AI subtitle below) plus the icon-left-of-title pattern used on
 * the main app pages (Bookings, etc.). Use this component on every
 * settings page — don't roll your own h1/h2.
 */
export function SettingsHeader({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-2.5">
        <Icon size={22} className="text-primary shrink-0" aria-hidden />
        <h1 className="text-2xl font-bold text-foreground leading-tight">{title}</h1>
      </div>
      {subtitle && (
        <p className="text-base text-muted-foreground mt-1.5">{subtitle}</p>
      )}
    </div>
  );
}
