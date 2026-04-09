"use client";

import { toggleTask } from "@/lib/actions/manager";
import { useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

export function TaskCheckbox({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const isDone = status === "done";

  return (
    <Checkbox
      checked={isDone}
      onCheckedChange={async () => {
        await toggleTask(id, status);
        toast.success("Task updated");
        router.refresh();
      }}
      className="mt-0.5"
    />
  );
}
