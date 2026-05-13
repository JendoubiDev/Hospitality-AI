"use client";

import { useEffect } from "react";

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      // Scope to /manager/ so guests on /book/* don't get the offline fallback
      // (which was /manager/home — redirecting unauthenticated guests to login).
      navigator.serviceWorker.register("/sw.js", { scope: "/manager/" }).catch(() => {});
    }
  }, []);

  return null;
}
