"use client";

import RoomForm from "../room-form";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";

export default function NewRoomPage() {
  const { tu } = useUnitLexicon();
  return (
    <div className="p-4 space-y-4">
      <h2 className="text-lg font-semibold text-foreground">{tu("rooms.addRoom")}</h2>
      <RoomForm />
    </div>
  );
}
