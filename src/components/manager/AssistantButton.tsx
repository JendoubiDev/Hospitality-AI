"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { AssistantChat } from "./AssistantChat";
import { cn } from "@/lib/utils";

export function AssistantButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Floating button */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "fixed z-40 h-12 w-12 rounded-full bg-primary text-primary-foreground shadow-lg",
          "flex items-center justify-center",
          "hover:scale-105 active:scale-95 transition-transform",
          // Mobile: above bottom tab bar
          "bottom-20 right-4",
          // Desktop: bottom-right
          "lg:bottom-6 lg:right-6"
        )}
      >
        <Sparkles size={20} />
      </button>

      {/* Mobile: full-screen sheet */}
      <div className="lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="h-[85vh] p-0 rounded-t-2xl">
            <AssistantChat onClose={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>

      {/* Desktop: side panel */}
      {open && (
        <div className="hidden lg:block fixed z-40 bottom-6 right-6 w-[400px] h-[600px] rounded-2xl border border-border bg-background shadow-2xl overflow-hidden">
          <AssistantChat onClose={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
