"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";

export default function AccountDeletedPage() {
  const { t } = useI18n();
  return (
    <main className="min-h-[60vh] flex items-center justify-center px-6 py-16">
      <div className="max-w-md text-center space-y-4">
        <CheckCircle2 size={40} className="text-primary mx-auto" />
        <h1 className="text-xl font-semibold text-foreground">{t("accountDeleted.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("accountDeleted.body")}</p>
        <Button asChild>
          <Link href="/">{t("accountDeleted.home")}</Link>
        </Button>
      </div>
    </main>
  );
}
