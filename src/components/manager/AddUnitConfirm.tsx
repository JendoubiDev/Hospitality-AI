"use client";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface AddUnitConfirmProps {
  open: boolean;
  currentMonthly: number;
  nextMonthly: number;
  currency: "EUR" | "CHF";
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirm-cost dialog shown before adding a room/unit on a per_unit plan.
 * Pure presentation — the caller owns the quote fetch and the create action.
 */
export function AddUnitConfirm({
  open, currentMonthly, nextMonthly, currency, onConfirm, onCancel,
}: AddUnitConfirmProps) {
  if (!open) return null;
  const sym = currency === "CHF" ? "CHF " : "€";
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adding a unit updates your plan</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Your monthly total changes from{" "}
          <span className="font-semibold text-foreground">{sym}{currentMonthly}</span>{" "}to{" "}
          <span className="font-semibold text-foreground">{sym}{nextMonthly}</span>/mo.
          The difference is prorated for the current period.
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button onClick={onConfirm}>Confirm</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
