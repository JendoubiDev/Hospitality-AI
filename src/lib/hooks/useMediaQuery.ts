"use client";

import { useState, useEffect } from "react";

/**
 * Hook that returns true when a CSS media query matches.
 * SSR-safe: defaults to false on the server.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia(query);
    requestAnimationFrame(() => setMatches(mql.matches));

    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, [query]);

  return matches;
}
