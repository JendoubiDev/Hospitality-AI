"use client";
import { useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { Search, SlidersHorizontal } from "lucide-react";

export interface ToolbarViewOption {
  value: string;
  icon: ReactNode;
  label: string;
}

export interface ListPageToolbarProps {
  search?: {
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    ariaLabel?: string;
  };
  filters?: ReactNode;
  activeFilterCount?: number;
  filtersLabel?: string;
  view?: {
    value: string;
    onChange: (v: string) => void;
    options: ToolbarViewOption[];
  };
  action?: ReactNode;
}

export function ListPageToolbar({
  search,
  filters,
  activeFilterCount = 0,
  filtersLabel = "Filtri",
  view,
  action,
}: ListPageToolbarProps) {
  const [sheetOpen, setSheetOpen] = useState(false);

  const viewToggle =
    view && view.options.length > 0 ? (
      <div className="hidden sm:inline-flex rounded-full border border-input overflow-hidden shrink-0">
        {view.options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-label={o.label}
            aria-pressed={view.value === o.value}
            onClick={() => view.onChange(o.value)}
            className={
              "px-2.5 py-1.5 text-sm transition-colors " +
              (view.value === o.value
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground")
            }
          >
            {o.icon}
          </button>
        ))}
      </div>
    ) : null;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {search && (
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
          />
          <Input
            value={search.value}
            onChange={(e) => search.onChange(e.target.value)}
            placeholder={search.placeholder}
            aria-label={search.ariaLabel ?? search.placeholder}
            className="pl-9 rounded-full"
          />
        </div>
      )}
      {filters && (
        <div className="hidden lg:flex items-center gap-2">{filters}</div>
      )}
      {filters && (
        <div className="lg:hidden">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={() => setSheetOpen(true)}
          >
            <SlidersHorizontal size={15} />
            {filtersLabel}
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="ml-1">
                {activeFilterCount}
              </Badge>
            )}
          </Button>
          <ResponsiveDialog open={sheetOpen} onOpenChange={setSheetOpen}>
            <ResponsiveDialogContent>
              <ResponsiveDialogHeader>
                <ResponsiveDialogTitle>{filtersLabel}</ResponsiveDialogTitle>
              </ResponsiveDialogHeader>
              <div className="px-4 pb-4 space-y-3 [&_button]:w-full [&_[role=combobox]]:w-full">
                {filters}
              </div>
            </ResponsiveDialogContent>
          </ResponsiveDialog>
        </div>
      )}
      {viewToggle}
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
