"use client";

import { createContext, useContext, useCallback, useRef, useEffect } from "react";
import { toast } from "sonner";

type UndoAction = {
  label: string;
  undo: () => void | Promise<void>;
};

type UndoContextValue = {
  /** Register an undoable action. Shows toast with Undo button. Auto-expires after 5s. */
  pushUndo: (action: UndoAction) => void;
  /** Trigger the last undo (called by Cmd+Z). */
  triggerUndo: () => void;
};

const UndoContext = createContext<UndoContextValue>({
  pushUndo: () => {},
  triggerUndo: () => {},
});

export function UndoProvider({ children, undoLabel }: { children: React.ReactNode; undoLabel: string }) {
  const lastAction = useRef<UndoAction | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearLast = useCallback(() => {
    lastAction.current = null;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  }, []);

  const pushUndo = useCallback((action: UndoAction) => {
    // Clear previous
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    lastAction.current = action;

    // Auto-expire after 5 seconds
    timeoutRef.current = setTimeout(() => {
      lastAction.current = null;
    }, 5000);

    // Show toast with undo button
    toast.success(action.label, {
      action: {
        label: undoLabel,
        onClick: () => {
          if (lastAction.current) {
            lastAction.current.undo();
            lastAction.current = null;
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
          }
        },
      },
      duration: 5000,
    });
  }, [undoLabel]);

  const triggerUndo = useCallback(() => {
    if (lastAction.current) {
      const action = lastAction.current;
      action.undo();
      clearLast();
      toast.info(`${undoLabel}: ${action.label}`);
    }
  }, [clearLast, undoLabel]);

  // Cmd+Z / Ctrl+Z listener
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Only trigger if not typing in an input/textarea
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
        if (lastAction.current) {
          e.preventDefault();
          triggerUndo();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [triggerUndo]);

  return (
    <UndoContext.Provider value={{ pushUndo, triggerUndo }}>
      {children}
    </UndoContext.Provider>
  );
}

export function useUndo() {
  return useContext(UndoContext);
}
