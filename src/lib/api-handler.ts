import { NextResponse, type NextRequest } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getRequestId } from "@/lib/request-id";
import { ApiError, toSafeError } from "@/lib/api-error";

type ApiHandler<C> = (req: NextRequest, ctx: C) => Promise<Response> | Response;

/**
 * E-10 (audit): wrap a route handler so every UNHANDLED error becomes one
 * consistent, safe shape — `{ error: <safe message> }` with a 500 — logged with
 * the request-id (E-7 correlation) + Sentry, instead of each of the ~146 routes
 * hand-rolling its own try/catch. This is the sanctioned pattern for new/edited
 * routes; adoption across existing routes is incremental.
 *
 * - Throw `ApiError(code, message, status)` inside the handler for a CONTROLLED
 *   response (its status + message are returned as `{ error: message, code }`).
 * - Any other throw → a safe generic 500 (real message in dev, generic in prod).
 * - Early-return Responses (validation 400s, auth 401s, dbErrorResponse, …) pass
 *   through untouched — the wrapper only intercepts thrown errors.
 *
 * Usage:
 *   export const POST = withApiHandler(async (req) => { … }, "api/thing");
 */
export function withApiHandler<C = unknown>(
  handler: ApiHandler<C>,
  context?: string,
): ApiHandler<C> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) {
        return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
      }
      const requestId = await getRequestId();
      const label = context ?? req.nextUrl.pathname;
      console.error(`[${label}]${requestId ? ` [${requestId}]` : ""}`, err);
      Sentry.captureException(err, { extra: { context: label, requestId } });
      return NextResponse.json({ error: toSafeError(err) }, { status: 500 });
    }
  };
}
