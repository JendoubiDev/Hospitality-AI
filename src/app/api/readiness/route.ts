import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 10;

// A bounded readiness probe must never hang — cap each dependency check.
const CHECK_TIMEOUT_MS = 3000;

function withTimeout<T>(p: PromiseLike<T>, ms: number): Promise<T> {
  return Promise.race([
    Promise.resolve(p),
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

/**
 * E-3 (audit): DEEP readiness probe, distinct from /api/health.
 *
 * /api/health = liveness + env-presence (fast, "is the process up + are the
 * secrets configured"). This checks the instance can actually REACH its
 * critical dependency — the database — within a bounded time, so a load
 * balancer / deploy gate can pull an instance that can't serve real traffic.
 *
 * 200 { status: "ready" } when all critical deps respond; 503 { status:
 * "not_ready" } otherwise. Public (status only — no secret/config leak).
 */
export async function GET() {
  const checks: Record<string, "ok" | "error"> = {};

  // Database: a real round-trip, not just env presence.
  try {
    const admin = createAdminClient();
    const { error } = await withTimeout(
      admin.from("properties").select("id", { head: true, count: "exact" }),
      CHECK_TIMEOUT_MS,
    );
    checks.database = error ? "error" : "ok";
  } catch {
    checks.database = "error";
  }

  const ready = Object.values(checks).every((v) => v === "ok");
  return NextResponse.json(
    { status: ready ? "ready" : "not_ready", checks },
    { status: ready ? 200 : 503 },
  );
}
