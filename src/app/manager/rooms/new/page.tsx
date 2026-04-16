"use client";

import RoomForm from "../room-form";
import { useI18n } from "@/lib/i18n/context";

export default function NewRoomPage() {
  const { t } = useI18n();
  return (
    <div className="p-4 space-y-4">
      <h2 className="text-lg font-semibold text-foreground">{t("rooms.addRoom")}</h2>
      <RoomForm />
    </div>
  );
}
