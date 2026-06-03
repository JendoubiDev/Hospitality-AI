"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Info } from "lucide-react";

interface InfoPopoverProps {
  title: string;
  steps?: string[];
  note?: string;
  side?: "top" | "right" | "bottom" | "left";
}

export function InfoPopover({ title, steps, note, side = "right" }: InfoPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="text-muted-foreground hover:text-foreground transition-colors" aria-label={title}>
          <Info size={14} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 text-sm space-y-2" side={side}>
        <p className="font-semibold text-foreground">{title}</p>
        {steps && steps.length > 0 && (
          <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
            {steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        )}
        {note && (
          <p className="text-sm text-muted-foreground">{note}</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
