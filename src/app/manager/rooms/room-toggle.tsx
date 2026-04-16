"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { analytics } from "@/lib/analytics/events";
import { useI18n } from "@/lib/i18n/context";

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
  const [active, setActive] = useState(initialActive);
  const [loading, setLoading] = useState(false);

  const handleToggle = async (checked: boolean) => {
    setActive(checked);
    setLoading(true);
    try {
      await fetch("/api/rooms/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, active: checked }),
      });
      const name = roomName || t("common.room");
      toast.success(`${name} ${checked ? t("rooms.activated") : t("rooms.deactivated")}`);
      analytics.roomToggled(checked);
      onToggle?.(checked);
    } catch {
      setActive(!checked);
      toast.error(t("rooms.updateFailed"));
    }
    setLoading(false);
  };

  return (
    <Switch
      checked={active}
      onCheckedChange={handleToggle}
      disabled={loading}
      aria-label={active ? "Deactivate" : "Activate"}
    />
  );
}
