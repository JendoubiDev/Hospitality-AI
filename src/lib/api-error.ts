import { NextResponse } from "next/server";
import type { PostgrestError } from "@supabase/supabase-js";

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

export function apiError(
  code: string,
  message: string,
  status = 400
): Response {
  return Response.json({ error: { code, message } }, { status });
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
    case "23502":
    case "23514":
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    case "42501":
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    default:
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
