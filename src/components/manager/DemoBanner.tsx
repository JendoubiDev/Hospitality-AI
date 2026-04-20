"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

export function DemoBanner() {
  const { t } = useI18n();
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (
        data.user?.email?.includes("demo") ||
        data.user?.user_metadata?.is_demo === true
      ) {
        setIsDemo(true);
      }
    });
  }, []);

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
