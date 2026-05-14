import * as Sentry from "@sentry/nextjs";

/**
 * Tag the current Sentry scope with host context so that any error captured
 * in the same request is routed to the right pilot Slack channel by
 * `/api/sentry/webhook`.
 *
 * Call this as early as possible in a request handler that knows which host
 * the request belongs to — typically right after resolving the property /
 * authenticated user. Both fields are optional; pass whichever you have.
 *
 * Sentry's tag scope is per-isolation (per request in Next.js App Router),
 * so tags set here do not leak into concurrent unrelated requests.
 */
export function setHostContext(args: {
  ownerId?: string | null;
  propertyId?: string | null;
}): void {
  if (args.ownerId) Sentry.setTag("owner_id", args.ownerId);
  if (args.propertyId) Sentry.setTag("property_id", args.propertyId);
}
