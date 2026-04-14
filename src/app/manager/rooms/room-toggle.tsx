"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { analytics } from "@/lib/analytics/events";

export function RoomToggle({
  id,
  active: initialActive,
  onToggle,
}: {
  id: string;
  active: boolean;
  onToggle?: (active: boolean) => void;
}) {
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
      toast.success("Room updated");
      analytics.roomToggled(checked);
      onToggle?.(checked);
    } catch {
      setActive(!checked); // Revert on error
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
