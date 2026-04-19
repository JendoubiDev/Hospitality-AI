"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";

export default function ManagerError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 gap-4">
      <Alert variant="destructive" className="max-w-md">
        <AlertDescription>
          {t("error.pageLoadFailed")}
        </AlertDescription>
      </Alert>
      <div className="flex gap-3">
        <Button onClick={reset} variant="outline">
          {t("error.tryAgain")}
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/manager/home">{t("error.goHome")}</Link>
        </Button>
      </div>
    </div>
  );
}
