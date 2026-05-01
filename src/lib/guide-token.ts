import { createHmac, timingSafeEqual } from "crypto";

const SECRET = process.env.GUIDE_TOKEN_SECRET || "";
const TOKEN_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

// Don't throw at import time — that breaks `next build`. Per-function guards
// fail loudly when a token is actually requested in production. The warning
// below fires at cold-start so Sentry/logs surface the misconfiguration early.
if (process.env.NODE_ENV === "production" && !process.env.GUIDE_TOKEN_SECRET) {
  console.error("[startup] GUIDE_TOKEN_SECRET is not set — guide token generation will fail at runtime");
}

/**
 * Generates a signed, time-limited token for accessing a guest guide.
 * Token format: `{timestamp}.{hmac-sha256}`
 */
export function generateGuideToken(bookingId: string): string {
  if (!SECRET) throw new Error("GUIDE_TOKEN_SECRET is not set");
  const timestamp = Date.now().toString();
  const payload = `${bookingId}:${timestamp}`;
  const sig = createHmac("sha256", SECRET).update(payload).digest("hex");
  return `${timestamp}.${sig}`;
}

/**
 * Validates a guide token. Returns true only if the signature matches and
 * the token is not older than 14 days.
 */
export function validateGuideToken(bookingId: string, token: string): boolean {
  if (!SECRET) return false;
  const dotIndex = token.indexOf(".");
  if (dotIndex === -1) return false;
  const timestamp = token.slice(0, dotIndex);
  const sig = token.slice(dotIndex + 1);
  if (!timestamp || !sig) return false;
  const ts = parseInt(timestamp, 10);
  if (isNaN(ts) || Date.now() - ts > TOKEN_TTL_MS) return false;
  const expected = createHmac("sha256", SECRET)
    .update(`${bookingId}:${timestamp}`)
    .digest("hex");
  try {
    const sigBuf = Buffer.from(sig, "hex");
    const expBuf = Buffer.from(expected, "hex");
    if (sigBuf.length !== expBuf.length) return false;
    return timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}
