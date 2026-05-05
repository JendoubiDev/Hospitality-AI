"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Check, ChevronDown, Building2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlan } from "@/lib/plans/context";
import Link from "next/link";

type Property = {
  id: string;
  name: string;
  address?: string;
};

export function PropertySwitcher({ currentPropertyId }: { currentPropertyId?: string }) {
  const { has } = usePlan();
  const [open, setOpen] = useState(false);
  const [properties, setProperties] = useState<Property[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>(currentPropertyId);
  const [switching, setSwitching] = useState<string | null>(null);

  // Sync the trigger label when the parent's currentPropertyId resolves
  // (PlanProvider hydrates async after mount).
  useEffect(() => {
    if (currentPropertyId) setActiveId(currentPropertyId);
  }, [currentPropertyId]);

  const isMulti = has("multi_property");

  const load = useCallback(async () => {
    if (!isMulti) return;
    try {
      const res = await fetch("/api/properties");
      if (res.ok) setProperties(await res.json());
    } catch {
      // silent
    }
  }, [isMulti]);

  useEffect(() => { load(); }, [load]);

  if (!isMulti || properties.length <= 1) return null;

  const active = properties.find((p) => p.id === activeId) ?? properties[0];

  async function switchTo(id: string) {
    if (id === activeId) { setOpen(false); return; }
    setSwitching(id);
    try {
      const res = await fetch("/api/properties/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ property_id: id }),
      });
      if (res.ok) {
        // Hard reload so the PlanProvider re-fetches /api/property and every
        // page-level useEffect that reads property-scoped data starts over
        // against the new active property cookie. router.refresh() alone only
        // re-runs server components, leaving client state on the previous
        // property.
        window.location.assign("/manager/home");
      }
    } finally {
      setSwitching(null);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-between h-9 px-3 gap-2 text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Building2 size={14} className="text-muted-foreground shrink-0" />
            <span className="text-sm font-medium truncate">{active?.name}</span>
          </div>
          <ChevronDown size={14} className="text-muted-foreground shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-1" align="start">
        <div className="space-y-0.5">
          {properties.map((p) => (
            <button
              key={p.id}
              type="button"
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors",
                p.id === activeId ? "bg-muted" : "hover:bg-muted/50"
              )}
              onClick={() => switchTo(p.id)}
              disabled={switching === p.id}
            >
              <Building2 size={14} className="text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{p.name}</p>
                {p.address && <p className="text-xs text-muted-foreground truncate">{p.address}</p>}
              </div>
              {p.id === activeId && <Check size={14} className="text-primary shrink-0" />}
            </button>
          ))}
        </div>

        <div className="border-t border-border mt-1 pt-1">
          <Link href="/manager/settings/properties">
            <button
              type="button"
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left hover:bg-muted/50 transition-colors"
            >
              <Plus size={14} className="text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Add property</span>
              <Badge variant="secondary" className="ml-auto text-xs">Business</Badge>
            </button>
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
