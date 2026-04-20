/**
 * Simple in-memory rate limiter.
 * For production, replace with Upstash Ratelimit or Vercel KV.
 */
const requests = new Map<string, { count: number; resetAt: number }>();

function evictExpired(now: number) {
  for (const [key, entry] of requests) {
    if (now > entry.resetAt) requests.delete(key);
  }
}

export function rateLimit(key: string, maxRequests: number, windowMs: number): { success: boolean; remaining: number } {
  const now = Date.now();

  // Inline TTL cleanup on every call to prevent unbounded Map growth
  evictExpired(now);

  const entry = requests.get(key);

  if (!entry || now > entry.resetAt) {
    requests.set(key, { count: 1, resetAt: now + windowMs });
    return { success: true, remaining: maxRequests - 1 };
  }

  if (entry.count >= maxRequests) {
    return { success: false, remaining: 0 };
  }

  entry.count++;
  return { success: true, remaining: maxRequests - entry.count };
}

export function rateLimitByUserId(userId: string, limit: number, windowMs: number): { success: boolean; remaining: number } {
  return rateLimit(`uid:${userId}`, limit, windowMs);
}

// Also clean up stale entries every 5 minutes as a safety net
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    evictExpired(Date.now());
  }, 5 * 60 * 1000);
}
