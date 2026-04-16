"use client";

import { usePathname, useRouter } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

const tabs = [
  { value: "property", href: "/manager/settings/property" },
  { value: "team", href: "/manager/settings/team" },
  { value: "account", href: "/manager/settings/account" },
  { value: "billing", href: "/manager/settings/billing" },
  { value: "notifications", href: "/manager/settings/notifications" },
  { value: "import", href: "/manager/settings/import" },
];

const tabLabels: Record<string, Record<string, string>> = {
  property: { en: "Property", it: "Proprietà", de: "Unterkunft", fr: "Propriété" },
  team: { en: "Team", it: "Team", de: "Team", fr: "Équipe" },
  account: { en: "Account", it: "Account", de: "Konto", fr: "Compte" },
  billing: { en: "Billing", it: "Fatturazione", de: "Abrechnung", fr: "Facturation" },
  notifications: { en: "Notifications", it: "Notifiche", de: "Benachrichtigungen", fr: "Notifications" },
  import: { en: "Import", it: "Importa", de: "Import", fr: "Import" },
};

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, locale } = useI18n();

  const activeTab = tabs.find((tab) => pathname.startsWith(tab.href))?.value || "property";

  return (
    <div className="p-4 lg:p-0 space-y-6">
      <div className="flex items-center gap-2">
        <Settings size={18} className="text-primary" />
        <h2 className="text-lg font-semibold text-foreground">{t("settings.title")}</h2>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => {
        const tab = tabs.find((t) => t.value === v);
        if (tab) router.push(tab.href);
      }}>
        <TabsList>
          {tabs.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tabLabels[tab.value]?.[locale] || tabLabels[tab.value]?.en}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {children}
    </div>
  );
}
