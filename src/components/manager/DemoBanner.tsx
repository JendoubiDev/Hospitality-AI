"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Sparkles } from "lucide-react";

export function DemoBanner() {
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email?.endsWith("@bedly.demo")) {
        setIsDemo(true);
      }
    });
  }, []);

  if (!isDemo) return null;

  return (
    <Alert variant="info">
      <Sparkles size={16} />
      <AlertDescription>
        You&apos;re exploring a demo with sample data. It resets daily.
      </AlertDescription>
    </Alert>
  );
}
