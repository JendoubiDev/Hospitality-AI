"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { analytics } from "@/lib/analytics/events";
import { useI18n } from "@/lib/i18n/context";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";
import { useUndo } from "@/lib/undo/context";

export function RoomToggle({
  id,
  active: initialActive,
  roomName,
  onToggle,
}: {
  id: string;
  active: boolean;
  roomName?: string;
  onToggle?: (active: boolean) => void;
}) {
  const { t } = useI18n();
  const { tu } = useUnitLexicon();
  const { pushUndo } = useUndo();
  const [active, setActive] = useState(initialActive);
  const [loading, setLoading] = useState(false);

  const applyToggle = async (checked: boolean) => {
    setActive(checked);
    setLoading(true);
    try {
      await fetch("/api/rooms/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, active: checked }),
      });
      analytics.roomToggled(checked);
      onToggle?.(checked);
    } catch {
      setActive(!checked);
    }
    setLoading(false);
  };

  const handleToggle = async (checked: boolean) => {
    await applyToggle(checked);
    const name = roomName || tu("common.room");
    const label = `${name} ${checked ? t("rooms.activated") : t("rooms.deactivated")}`;

    pushUndo({
      label,
      undo: () => applyToggle(!checked),
    });
  };

  return (
    <Switch
      checked={active}
      onCheckedChange={handleToggle}
      disabled={loading}
      aria-label={active ? t("common.active") : t("common.inactive")}
    />
  );
}
