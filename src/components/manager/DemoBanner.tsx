"use client";

import { useSession } from "@/lib/hooks/useSession";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

export function DemoBanner() {
  const { t } = useI18n();
  const { user } = useSession();

  const isDemo =
    user?.email?.includes("demo") ||
    user?.user_metadata?.is_demo === true;

  if (!isDemo) return null;

  return (
    <Alert variant="info">
      <Sparkles size={16} />
      <AlertTitle>
        {t("demo.banner")}
      </AlertTitle>
    </Alert>
  );
}
