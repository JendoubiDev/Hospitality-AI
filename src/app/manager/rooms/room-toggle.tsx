"use client";

import { toggleRoomActive } from "@/lib/actions/rooms";
import { useRouter } from "next/navigation";

export function RoomToggle({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();

  return (
    <button
      onClick={async () => {
        await toggleRoomActive(id, !active);
        router.refresh();
      }}
      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
        active
          ? "bg-green-100 text-green-700"
          : "bg-gray-100 text-gray-500"
      }`}
    >
      {active ? "Active" : "Inactive"}
    </button>
  );
}
