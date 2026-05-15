"use client";

import { useState, useEffect, useCallback } from "react";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const { t } = useI18n();
  const { has, propertyName } = usePlan();
  const [open, setOpen] = useState(false);
  const [properties, setProperties] = useState<Property[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>(currentPropertyId);
  const [switching, setSwitching] = useState<string | null>(null);
  
  const [giftCode, setGiftCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState("");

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

  const handleRedeem = async () => {
    if (!giftCode.trim()) return;
    setRedeeming(true);
    setRedeemError("");
    try {
      const res = await fetch("/api/billing/gift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: giftCode })
      });
      if (res.ok) {
        window.location.assign("/manager/home");
      } else {
        const data = await res.json();
        setRedeemError(data.error || "Failed to redeem code");
      }
    } catch (err) {
      setRedeemError("An error occurred");
    } finally {
      setRedeeming(false);
    }
  };

  if (!isMulti) {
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
              <span className="text-sm font-medium truncate">{propertyName || "Property"}</span>
            </div>
            <ChevronDown size={14} className="text-muted-foreground shrink-0" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-3" align="start">
          <div className="space-y-3">
             <div className="text-sm">
               <span className="font-semibold block text-foreground mb-1">{t("propertySwitcher.multi")}</span>
               <span className="text-muted-foreground">{t("propertySwitcher.multiDesc")}</span>
             </div>
             <div className="space-y-2">
               <div className="flex gap-2">
                 <Input
                   type="text"
                   value={giftCode}
                   onChange={e => setGiftCode(e.target.value)}
                   placeholder={t("propertySwitcher.giftCode")}
                   className="h-8 text-sm"
                 />
                 <Button size="sm" className="h-8 px-3" onClick={handleRedeem} disabled={redeeming || !giftCode.trim()}>
                   {redeeming ? "..." : t("common.apply")}
                 </Button>
               </div>
               {redeemError && <p className="text-xs text-destructive">{redeemError}</p>}
             </div>
             <Button className="w-full" size="sm" variant="outline" asChild>
               <Link href="/manager/settings/billing">{t("propertySwitcher.upgrade")}</Link>
             </Button>
          </div>
        </PopoverContent>
      </Popover>
    );
  }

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
              <span className="text-sm text-muted-foreground">{t("propertySwitcher.add")}</span>
              <Badge variant="secondary" className="ml-auto text-xs">{t("propertySwitcher.business")}</Badge>
            </button>
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
