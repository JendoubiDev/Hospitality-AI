"use client";

import { toggleTask } from "@/lib/actions/manager";
import { useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { useI18n } from "@/lib/i18n/context";
import { useUndo } from "@/lib/undo/context";

export function TaskCheckbox({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const { t } = useI18n();
  const { pushUndo } = useUndo();
  const isDone = status === "done";

  return (
    <Checkbox
      checked={isDone}
      onCheckedChange={async () => {
        await toggleTask(id, status);
        const label = isDone ? t("toast.taskReopened") : t("toast.taskCompleted");
        const previousStatus = status;

        pushUndo({
          label,
          undo: async () => {
            await toggleTask(id, isDone ? "done" : "pending");
            router.refresh();
          },
        });

        router.refresh();
      }}
      className="mt-0.5"
    />
  );
}
