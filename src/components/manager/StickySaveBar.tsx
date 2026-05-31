"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";

/**
 * Bottom-sticky save bar that appears when a batch-edit form is dirty.
 * Drop into the manager pages that batch state into a single Save action
 * (Property settings, Notifications, Room edit) for consistent UX.
 *
 * Renders nothing when `visible=false` so callers can pass `isDirty`
 * directly without a wrapping conditional.
 */
export function StickySaveBar({
  visible,
  saving,
  onSave,
  message,
  saveLabel,
}: {
  visible: boolean;
  saving: boolean;
  onSave: () => void | Promise<void>;
  /** Override the default "Unsaved changes" line. */
  message?: string;
  /** Override the default "Save" label. */
  saveLabel?: string;
}) {
  const { t } = useI18n();
  if (!visible) return null;

  return (
    <div className="sticky bottom-4 z-10">
      <Card className="shadow-lg border-primary/20 bg-background">
        <CardContent className="p-3 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {message ?? t("property.unsavedChanges")}
          </p>
          <Button onClick={onSave} disabled={saving}>
            {saving ? "..." : saveLabel ?? t("settings.save")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
