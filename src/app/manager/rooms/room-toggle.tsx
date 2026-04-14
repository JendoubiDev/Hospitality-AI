"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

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
      onToggle?.(checked);
    } catch {
      setActive(!checked); // Revert on error
    }
    setLoading(false);
  };

  return (
    <div className="flex items-center gap-2">
      <Switch
        checked={active}
        onCheckedChange={handleToggle}
        disabled={loading}
      />
      <span className={`text-xs font-medium ${active ? "text-green-600" : "text-muted-foreground"}`}>
        {active ? "Active" : "Inactive"}
      </span>
    </div>
  );
}
