"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Check, ChevronDown, Building2, Plus, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlan } from "@/lib/plans/context";
import Link from "next/link";
import { useScope } from "@/lib/scope/context";
import { pathMode } from "@/lib/scope/path-mode";

/**
 * Sidebar property switcher. Behavior depends on the current pathname
 * classified by pathMode():
 *
 * - aggregate pages (Home, Rooms, Bookings, ...): first option is
 *   "All properties" (clears scope cookie). Selecting a specific
 *   property filters every aggregate page to it.
 * - per-property pages (Settings, single Room/Booking, Extras): "All
 *   properties" is omitted; the switcher acts as a context selector.
 * - hidden pages (login, security, ai): renders null.
 */
export function PropertySwitcher() {
  const { t } = useI18n();
  const { has, propertyName } = usePlan();
  const pathname = usePathname();
  const { scope, properties, setScope } = useScope();
  const [open, setOpen] = useState(false);

  const [giftCode, setGiftCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState("");

  const isMulti = has("multi_property");
  const mode = pathMode(pathname);

  if (mode === "hidden") return null;

  // Free plan path: keep the existing upgrade prompt UI
  if (!isMulti) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" className="w-full justify-between h-9 px-3 gap-2 text-left">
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
                  onChange={(e) => setGiftCode(e.target.value)}
                  placeholder={t("propertySwitcher.giftCode")}
                  className="h-8 text-sm"
                />
                <Button
                  size="sm"
                  className="h-8 px-3"
                  onClick={async () => {
                    if (!giftCode.trim()) return;
                    setRedeeming(true);
                    setRedeemError("");
                    try {
                      const res = await fetch("/api/billing/gift", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ code: giftCode }),
                      });
                      if (res.ok) {
                        window.location.assign("/manager/home");
                      } else {
                        const data = await res.json();
                        setRedeemError(data.error || "Failed to redeem code");
                      }
                    } catch {
                      setRedeemError("An error occurred");
                    } finally {
                      setRedeeming(false);
                    }
                  }}
                  disabled={redeeming || !giftCode.trim()}
                >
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

  // Multi-property path: aggregate or context-required mode
  const activeProperty = scope === "all" ? null : properties.find((p) => p.id === scope);
  const triggerLabel =
    scope === "all" && mode === "aggregate"
      ? t("propertySwitcher.allProperties")
      : activeProperty?.name ?? properties[0]?.name ?? "Property";

  const TriggerIcon = scope === "all" && mode === "aggregate" ? Globe : Building2;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="w-full justify-between h-9 px-3 gap-2 text-left">
          <div className="flex items-center gap-2 min-w-0">
            <TriggerIcon size={14} className="text-muted-foreground shrink-0" />
            <span className="text-sm font-medium truncate">{triggerLabel}</span>
          </div>
          <ChevronDown size={14} className="text-muted-foreground shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-1" align="start">
        <div className="space-y-0.5">
          {mode === "aggregate" && (
            <button
              type="button"
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors",
                scope === "all" ? "bg-muted" : "hover:bg-muted/50"
              )}
              onClick={() => {
                setOpen(false);
                if (scope !== "all") void setScope("all");
              }}
            >
              <Globe size={14} className="text-muted-foreground shrink-0" />
              <span className="flex-1 text-sm font-medium">{t("propertySwitcher.allProperties")}</span>
              {scope === "all" && <Check size={14} className="text-primary shrink-0" />}
            </button>
          )}

          {properties.map((p) => (
            <button
              key={p.id}
              type="button"
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors",
                p.id === scope ? "bg-muted" : "hover:bg-muted/50"
              )}
              onClick={() => {
                setOpen(false);
                if (p.id !== scope) void setScope(p.id);
              }}
            >
              <Building2 size={14} className="text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{p.name}</p>
              </div>
              {p.id === scope && <Check size={14} className="text-primary shrink-0" />}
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
