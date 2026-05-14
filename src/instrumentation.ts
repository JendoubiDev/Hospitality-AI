import * as Sentry from "@sentry/nextjs";

/**
 * Required by @sentry/nextjs v8+ to load the server / edge runtime SDK.
 * Without this file the legacy `sentry.server.config.ts` and
 * `sentry.edge.config.ts` are never executed — every server-side
 * Sentry.captureException becomes a no-op (eventId returned but no
 * client to flush). Discovered 2026-05-14 via /api/dev/sentry-smoke
 * diagnostics returning `sdkInitialized: false`.
 *
 * `onRequestError` wires App Router route handlers into the SDK so
 * unhandled exceptions thrown inside `app/api/**` routes are captured
 * automatically (in addition to anything we capture explicitly).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
