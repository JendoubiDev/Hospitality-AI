import { NextResponse } from "next/server";
import type { PostgrestError } from "@supabase/supabase-js";

/**
 * M-11: Returns a safe, generic error message for catch blocks.
 * Never expose raw DB / library error messages to clients — they leak
 * table names, column names, constraint names, and internal paths.
 *
 * Usage:
 *   catch (err) {
 *     console.error("[my-route]", err);
 *     return NextResponse.json({ error: toSafeError(err) }, { status: 500 });
 *   }
 */
export function toSafeError(
  err: unknown,
  fallback = "Internal server error"
): string {
  if (process.env.NODE_ENV !== "production") {
    // In development, surface the real message so engineers can debug.
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
  }
  return fallback;
}

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number = 400
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// E-10: the ONE canonical error shape — flat `{ error: <message> }` (+ optional
// `code`), matching the ~146 routes that already return `{ error: "..." }`.
// (Previously this returned a nested `{ error: { code, message } }` and was used
// 0×; flattened so a single shape is safe to standardize on.)
export function apiError(
  code: string,
  message: string,
  status = 400
): Response {
  return Response.json({ error: message, code }, { status });
}

// Maps Postgres error codes to safe client messages.
// Logs the full error server-side; never exposes table/column/RLS names.
export function dbErrorResponse(
  error: PostgrestError | unknown,
  context: string
): NextResponse {
  const pg = error as PostgrestError | null;
  console.error(`[${context}]`, {
    code: pg?.code,
    message: pg?.message,
    hint: pg?.hint,
    details: pg?.details,
  });
  switch (pg?.code) {
    case "23505":
      return NextResponse.json({ error: "Already exists" }, { status: 409 });
    case "23P01":
      // exclusion_violation — booking-overlap constraint OR the iCal-block trigger
      // (C-2/C-3). The manual booking path previously surfaced this as a generic
      // 500; return a clean 409 so the manager sees "dates unavailable".
      return NextResponse.json({ error: "Those dates are no longer available." }, { status: 409 });
    case "23502":
    case "23514":
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    case "42501":
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    default:
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
