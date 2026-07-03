import type { ErrorEvent } from "@sentry/nextjs";

/**
 * E-7 (audit): promote the per-request correlation id (`x-request-id`, minted by
 * proxy.ts and forwarded on every request) from the captured request headers to
 * a Sentry `request_id` tag. Makes every error searchable + joinable by request
 * across Sentry issues and the app's `*_logs` tables — with zero per-route
 * adoption. Composed into each config's beforeSend. Never throws (must never
 * block an event send).
 */
export function tagRequestId(event: ErrorEvent): ErrorEvent {
  try {
    const headers = event.request?.headers as Record<string, string | string[]> | undefined;
    if (headers) {
      // Header casing depends on how Sentry captured it — check the common forms.
      const raw = headers["x-request-id"] ?? headers["X-Request-Id"] ?? headers["X-Request-ID"];
      const value = Array.isArray(raw) ? raw[0] : raw;
      if (value) {
        event.tags = { ...event.tags, request_id: value };
      }
    }
  } catch {
    // never block a send on enrichment
  }
  return event;
}
