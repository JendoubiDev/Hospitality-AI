import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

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
  const result = await limiter.limit(key);
  return { success: result.success, remaining: result.remaining };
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
    return (await r.exists(`bedly_lock:${key}`)) === 1;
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
