import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import * as Sentry from "@sentry/nextjs";

// ─── Upstash (production — shared across all Vercel instances) ───────────────

let redis: Redis | null = null;

function getRedis(): Redis | null {
  if (redis) return redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    redis = new Redis({ url, token });
  }
  return redis;
}

async function upstashLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<{ success: boolean; remaining: number }> {
  const r = getRedis()!;
  const limiter = new Ratelimit({
    redis: r,
    limiter: Ratelimit.slidingWindow(maxRequests, `${Math.round(windowMs / 1000)} s`),
    prefix: "bedly_rl",
  });
  try {
    const result = await limiter.limit(key);
    return { success: result.success, remaining: result.remaining };
  } catch (err) {
    // Upstash unavailable — fail open so a Redis outage doesn't lock out
    // all users. Supabase's own per-project OTP ceiling is the backstop.
    // Capture to Sentry so ops gets alerted in real time instead of just
    // a line in Vercel runtime logs.
    Sentry.captureException(err, {
      tags: { component: "rate-limit", path: "upstashLimit" },
      extra: { key },
    });
    console.error("[rate-limit] Upstash error — falling back to in-memory:", err);
    return inMemoryLimit(key, maxRequests, windowMs);
  }
}

// ─── In-memory fallback (local dev / test — no Upstash env vars) ─────────────

const inMemory = new Map<string, { count: number; resetAt: number }>();
const inMemoryLocks = new Map<string, number>();

function evictExpired(now: number) {
  for (const [key, entry] of inMemory) {
    if (now > entry.resetAt) inMemory.delete(key);
  }
  for (const [key, resetAt] of inMemoryLocks) {
    if (now > resetAt) inMemoryLocks.delete(key);
  }
}

function inMemoryLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { success: boolean; remaining: number } {
  const now = Date.now();
  evictExpired(now);
  const entry = inMemory.get(key);
  if (!entry || now > entry.resetAt) {
    inMemory.set(key, { count: 1, resetAt: now + windowMs });
    return { success: true, remaining: maxRequests - 1 };
  }
  if (entry.count >= maxRequests) return { success: false, remaining: 0 };
  entry.count++;
  return { success: true, remaining: maxRequests - entry.count };
}

// Safety-net eviction every 5 min so the Map doesn't grow unbounded in dev
if (typeof setInterval !== "undefined") {
  setInterval(() => evictExpired(Date.now()), 5 * 60 * 1000);
}

// Error once at module load so Vercel surfaces this as an error-level log.
if (typeof process !== "undefined" && process.env.NODE_ENV === "production" && !process.env.UPSTASH_REDIS_REST_URL) {
  const msg = "[rate-limit] CRITICAL: UPSTASH_REDIS_REST_URL not set — in-memory rate limits active. NOT safe for multi-instance Vercel deployments.";
  console.error(msg);
  // B-5 (audit): don't just log — a missing/dropped env var silently degrades
  // per-IP limits to per-instance in-memory (≈ ineffective across Vercel's
  // fleet, including OTP throttling). Page ops via Sentry so it's caught.
  Sentry.captureMessage(msg, {
    level: "error",
    tags: { component: "rate-limit", path: "module-init" },
  });
}

async function upstashLimitFailClosed(
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<{ success: boolean; remaining: number }> {
  const r = getRedis()!;
  const limiter = new Ratelimit({
    redis: r,
    limiter: Ratelimit.slidingWindow(maxRequests, `${Math.round(windowMs / 1000)} s`),
    prefix: "bedly_rl",
  });
  try {
    const result = await limiter.limit(key);
    return { success: result.success, remaining: result.remaining };
  } catch (err) {
    // B-5 (audit): unlike the general-purpose limiter, an auth-sensitive path
    // (OTP verification) must fail CLOSED on a Redis outage — falling back to
    // per-instance in-memory counting is equivalent to no brute-force
    // protection at all across Vercel's fleet.
    Sentry.captureException(err, {
      tags: { component: "rate-limit", path: "upstashLimitFailClosed" },
      extra: { key },
    });
    console.error("[rate-limit] Upstash error — failing CLOSED (auth-sensitive path):", err);
    return { success: false, remaining: 0 };
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function rateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<{ success: boolean; remaining: number }> {
  if (getRedis()) return upstashLimit(key, maxRequests, windowMs);
  return inMemoryLimit(key, maxRequests, windowMs);
}

/**
 * Same contract as `rateLimit`, but denies the request instead of falling
 * back to in-memory counting when Upstash is configured yet unreachable.
 * Reserve for auth-sensitive paths (OTP verification) where a Redis outage
 * degrading to "effectively unlimited across the fleet" is worse than
 * briefly rejecting real users. Still uses the in-memory limiter when Redis
 * isn't configured at all (local dev / test), so that ergonomics don't change.
 */
export async function rateLimitFailClosed(
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<{ success: boolean; remaining: number }> {
  if (getRedis()) return upstashLimitFailClosed(key, maxRequests, windowMs);
  return inMemoryLimit(key, maxRequests, windowMs);
}

export async function rateLimitByUserId(
  userId: string,
  limit: number,
  windowMs: number,
): Promise<{ success: boolean; remaining: number }> {
  return rateLimit(`uid:${userId}`, limit, windowMs);
}

export async function isLockedOut(key: string): Promise<boolean> {
  const r = getRedis();
  if (r) {
    try {
      return (await r.exists(`bedly_lock:${key}`)) === 1;
    } catch (err) {
      // Fail open — Supabase's per-project OTP ceiling is the abuse backstop
      // when Upstash is unreachable, and locking everyone out on a Redis
      // outage is strictly worse than briefly losing the verify-otp lockout.
      Sentry.captureException(err, {
        tags: { component: "rate-limit", path: "isLockedOut" },
        extra: { key },
      });
      console.error("[rate-limit] Upstash error in isLockedOut — failing open:", err);
      return false;
    }
  }
  const resetAt = inMemoryLocks.get(key);
  if (!resetAt) return false;
  if (Date.now() > resetAt) {
    inMemoryLocks.delete(key);
    return false;
  }
  return true;
}

export async function recordFailureAndMaybeLock(
  key: string,
  maxFailures: number,
  windowMs: number,
  lockMs: number,
): Promise<boolean> {
  const r = getRedis();
  if (r) {
    try {
      const failureKey = `bedly_fail:${key}`;
      const lockKey = `bedly_lock:${key}`;
      const count = await r.incr(failureKey);
      if (count === 1) {
        await r.pexpire(failureKey, windowMs);
      }
      if (count >= maxFailures) {
        await r.psetex(lockKey, lockMs, "1");
        await r.del(failureKey);
        return true;
      }
      return false;
    } catch (err) {
      // Fail open — same rationale as isLockedOut: better to lose failure
      // tracking briefly than to wedge the verify path on a Redis outage.
      Sentry.captureException(err, {
        tags: { component: "rate-limit", path: "recordFailureAndMaybeLock" },
        extra: { key },
      });
      console.error("[rate-limit] Upstash error in recordFailureAndMaybeLock — failing open:", err);
      return false;
    }
  }

  const now = Date.now();
  evictExpired(now);
  const entry = inMemory.get(key);
  const nextEntry =
    !entry || now > entry.resetAt
      ? { count: 1, resetAt: now + windowMs }
      : { count: entry.count + 1, resetAt: entry.resetAt };

  if (nextEntry.count >= maxFailures) {
    inMemory.delete(key);
    inMemoryLocks.set(key, now + lockMs);
    return true;
  }

  inMemory.set(key, nextEntry);
  return false;
}

export async function clearFailureRecord(key: string): Promise<void> {
  const r = getRedis();
  if (r) {
    await r.del(`bedly_fail:${key}`);
    return;
  }
  inMemory.delete(key);
}

/**
 * True when an E2E test environment has explicitly opted out of rate limiting.
 * Double-locked: requires E2E_OTP_BYPASS="true" AND a non-production VERCEL_ENV,
 * so it is inert on Vercel production and only active in local/CI runs (and on
 * staging ONLY if someone deliberately sets the var there). Warns once at first
 * activation so an accidental staging set is visible in logs.
 */
let _bypassWarned = false;
export function isE2ERateLimitBypass(): boolean {
  const active =
    process.env.E2E_OTP_BYPASS === "true" && process.env.VERCEL_ENV !== "production";
  if (active && !_bypassWarned) {
    _bypassWarned = true;
    console.warn(
      `[rate-limit] E2E bypass ACTIVE — rate limiting disabled (VERCEL_ENV=${process.env.VERCEL_ENV ?? "unset"})`,
    );
  }
  return active;
}
