import { headers } from "next/headers";

/**
 * E-7 (audit): the per-request correlation id, minted (or passed through) by
 * proxy.ts and forwarded as the `x-request-id` request header (also echoed on
 * the response). Read it in a route/log so a single failing call can be traced
 * across the app and its `*_logs` tables:
 *
 *   const rid = await getRequestId();
 *   console.error(`[api/bookings] ${rid} — ...`, err);
 *
 * Returns null outside a request scope (e.g. cron/build) rather than throwing.
 */
export async function getRequestId(): Promise<string | null> {
  try {
    const h = await headers();
    return h.get("x-request-id");
  } catch {
    return null;
  }
}
