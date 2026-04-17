import { ViewTransition } from "react";
import { type ReactNode } from "react";

/**
 * Page transition using React's ViewTransition API.
 * Requires experimental.viewTransition: true in next.config.ts.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition name="page">
      {children}
    </ViewTransition>
  );
}
