"use client";

import { toggleTask } from "@/lib/actions/manager";
import { useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

export function TaskCheckbox({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const { t } = useI18n();
  const isDone = status === "done";

  return (
    <Checkbox
      checked={isDone}
      onCheckedChange={async () => {
        await toggleTask(id, status);
        toast.success(isDone ? t("toast.taskReopened") : t("toast.taskCompleted"));
        router.refresh();
      }}
      className="mt-0.5"
    />
  );
}
