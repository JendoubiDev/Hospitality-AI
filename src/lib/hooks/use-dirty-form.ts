"use client";

import { useEffect, useMemo } from "react";

/**
 * Tracks whether a form has unsaved changes by comparing a current snapshot
 * with a saved baseline. Installs a beforeunload warning so the browser
 * confirms before the user navigates away with unsaved work.
 *
 * Caller is responsible for producing the snapshots — typically:
 *   const current = JSON.stringify({ ...fields });
 *   const saved   = "<the value after the last successful save>"
 *
 * Both snapshots must be JSON-stringified for value equality. Pass the
 * saved snapshot as "" (empty string) on first load to defer dirty
 * detection until the initial data has been hydrated — `isDirty` only
 * fires once `saved` is a non-empty string and differs from `current`.
 *
 * @returns boolean — true when the user has unsaved changes
 */
export function useDirtyForm(
  current: string,
  saved: string,
  options: { onBeforeUnload?: boolean } = {},
): boolean {
  const { onBeforeUnload = true } = options;

  const isDirty = useMemo(
    () => saved !== "" && current !== saved,
    [current, saved],
  );

  useEffect(() => {
    if (!onBeforeUnload || !isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      // Modern browsers ignore the custom string and show their own
      // standard prompt — assigning returnValue is what triggers it.
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty, onBeforeUnload]);

  return isDirty;
}
