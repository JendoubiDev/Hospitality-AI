"use client";

import { UndoProvider } from "@/lib/undo/context";
import { useI18n } from "@/lib/i18n/context";

export function UndoWrapper({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return <UndoProvider undoLabel={t("common.undo")}>{children}</UndoProvider>;
}
