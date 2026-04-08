"use client";

import { toggleTask } from "@/lib/actions/manager";
import { useRouter } from "next/navigation";

export function TaskCheckbox({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const isDone = status === "done";

  return (
    <button
      onClick={async () => {
        await toggleTask(id, status);
        router.refresh();
      }}
      className={`mt-0.5 h-5 w-5 shrink-0 rounded-md border-2 flex items-center justify-center text-xs transition-colors ${
        isDone
          ? "bg-primary border-primary text-primary-foreground"
          : "border-border hover:border-primary/50"
      }`}
    >
      {isDone && "✓"}
    </button>
  );
}
