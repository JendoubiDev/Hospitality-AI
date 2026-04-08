"use client";

import { toggleRoomActive } from "@/lib/actions/rooms";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/switch";

export function RoomToggle({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();

  return (
    <Switch
      checked={active}
      onCheckedChange={async (checked) => {
        await toggleRoomActive(id, checked);
        router.refresh();
      }}
    />
  );
}
