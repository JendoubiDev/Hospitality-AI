"use client";

import { usePathname, useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { Settings, Users, UserCircle, CreditCard, Bell, Upload, Globe, Banknote, Building2 } from "lucide-react";

const tabs = [
  { value: "property", href: "/manager/settings/property", icon: Settings, labelKey: "settings.property" as const },
  { value: "properties", href: "/manager/settings/properties", icon: Building2, labelKey: "settings.properties" as const },
  { value: "team", href: "/manager/settings/team", icon: Users, labelKey: "settings.team" as const },
  { value: "payouts", href: "/manager/settings/payouts", icon: Banknote, labelKey: "settings.payouts" as const },
  { value: "account", href: "/manager/settings/account", icon: UserCircle, labelKey: "settings.account" as const },
  { value: "billing", href: "/manager/settings/billing", icon: CreditCard, labelKey: "billing.title" as const },
  { value: "notifications", href: "/manager/settings/notifications", icon: Bell, labelKey: "notifications.title" as const },
  { value: "import", href: "/manager/settings/import", icon: Upload, labelKey: "import.title" as const },
  { value: "visibility", href: "/manager/settings/visibility", icon: Globe, labelKey: "visibility.tab" as const },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();

  return (
    <div className="p-2 lg:p-0">
      {/* Mobile-only settings nav — scrollable pills */}
      <nav className="lg:hidden flex gap-1.5 overflow-x-auto pb-4 -mx-1 px-1 scrollbar-none" aria-label="Settings">
        {tabs.map((tab) => {
          const active = pathname.startsWith(tab.href);
          const Icon = tab.icon;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => router.push(tab.href)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap shrink-0",
                active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground bg-muted/50"
              )}
            >
              <Icon size={14} />
              {t(tab.labelKey)}
            </button>
          );
        })}
      </nav>

      {children}
    </div>
  );
}
