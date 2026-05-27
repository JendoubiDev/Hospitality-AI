"use client";

import { usePathname } from "next/navigation";
import { Info } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useScope } from "@/lib/scope/context";
import { useI18n } from "@/lib/i18n/context";
import { pathMode } from "@/lib/scope/path-mode";

/**
 * Visible reminder shown on aggregate pages when the host has narrowed
 * the property filter. Mounted in manager/layout.tsx above main content.
 *
 * - Hidden when scope = "all" (no filtering happening)
 * - Hidden on per-property pages (filter doesn't apply; switcher acts as
 *   context selector instead)
 * - Click "Show all" → setScope("all"), unmounts banner, router.refresh()
 */
export function ScopeBanner() {
  const { t } = useI18n();
  const { scope, properties, setScope } = useScope();
  const pathname = usePathname();

  if (scope === "all") return null;
  if (pathMode(pathname) !== "aggregate") return null;

  const propertyName = properties.find((p) => p.id === scope)?.name ?? "";

  return (
    <Alert variant="default" className="mb-4" role="status" aria-live="polite">
      <Info className="h-4 w-4" />
      <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
        <span>{t("scope.banner.filtered").replace("{name}", propertyName)}</span>
        <Button
          variant="link"
          size="sm"
          className="h-auto px-0"
          onClick={() => setScope("all")}
        >
          {t("scope.banner.showAll")}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
