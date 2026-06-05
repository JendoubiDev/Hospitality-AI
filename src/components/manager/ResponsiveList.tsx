"use client";
import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface ResponsiveColumn<T> {
  key: string;
  header: ReactNode;
  cell: (item: T) => ReactNode;
  hideBelow?: "md" | "lg";
  align?: "left" | "right" | "center";
}
export interface ResponsiveListProps<T> {
  items: T[];
  columns: ResponsiveColumn<T>[];
  renderCard: (item: T) => ReactNode;
  rowKey: (item: T) => string;
  onRowClick?: (item: T) => void;
  empty?: ReactNode;
}

const hideCls = { md: "hidden md:table-cell", lg: "hidden lg:table-cell" } as const;

export function ResponsiveList<T>({ items, columns, renderCard, rowKey, onRowClick, empty }: ResponsiveListProps<T>) {
  if (items.length === 0 && empty) return <>{empty}</>;
  return (
    <>
      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.key} className={cn(c.hideBelow && hideCls[c.hideBelow], c.align === "right" && "text-right", c.align === "center" && "text-center")}>
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item, i) => (
              <TableRow
                key={rowKey(item)}
                onClick={onRowClick ? () => onRowClick(item) : undefined}
                className={cn(onRowClick && "cursor-pointer", "hover:bg-primary/5", i % 2 === 1 && "bg-muted/30")}
              >
                {columns.map((c) => (
                  <TableCell key={c.key} className={cn(c.hideBelow && hideCls[c.hideBelow], c.align === "right" && "text-right", c.align === "center" && "text-center")}>
                    {c.cell(item)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="sm:hidden space-y-2">
        {items.map((item) => (
          <div
            key={rowKey(item)}
            onClick={onRowClick ? () => onRowClick(item) : undefined}
            className={cn("rounded-xl border border-border p-3", onRowClick && "cursor-pointer active:bg-muted/40")}
          >
            {renderCard(item)}
          </div>
        ))}
      </div>
    </>
  );
}
