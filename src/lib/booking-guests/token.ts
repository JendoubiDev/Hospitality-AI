import { createHmac, randomBytes, timingSafeEqual } from "crypto";

// Prefer a dedicated secret so guide links and upload links can be
// rotated independently. Falls back to GUIDE_TOKEN_SECRET during the
// migration window so all existing tokens remain valid.
const SECRET =
  process.env.BOOKING_GUEST_TOKEN_SECRET ||
  process.env.GUIDE_TOKEN_SECRET ||
  "";
const TOKEN_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

if (process.env.NODE_ENV === "production" && !process.env.BOOKING_GUEST_TOKEN_SECRET) {
  console.error(
    "[startup] BOOKING_GUEST_TOKEN_SECRET is not set — falling back to GUIDE_TOKEN_SECRET. " +
      "Set a dedicated secret so guide and upload-link rotations are independent.",
  );
}

/**
 * Per-guest upload token for the self-service /guest-doc/<token> page.
 * Format: `<random-32hex>.<timestamp>.<hmac>`
 * - The random component prevents two guests of the same booking from
 *   colliding on the URL
 * - The timestamp lets us expire tokens (TTL: 14 days)
 * - The HMAC binds the token to a specific booking_guest id, so a
 *   leaked token can't be reused on a different row
 *
 * Secret: BOOKING_GUEST_TOKEN_SECRET (falls back to GUIDE_TOKEN_SECRET).
 */
export function generateBookingGuestToken(bookingGuestId: string): {
  token: string;
  expiresAt: Date;
} {
  if (!SECRET) throw new Error("BOOKING_GUEST_TOKEN_SECRET (or GUIDE_TOKEN_SECRET fallback) is not set");
  const random = randomBytes(16).toString("hex");
  const timestamp = Date.now().toString();
  const payload = `${bookingGuestId}:${random}:${timestamp}`;
  const sig = createHmac("sha256", SECRET).update(payload).digest("hex");
  const token = `${random}.${timestamp}.${sig}`;
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);
  return { token, expiresAt };
}

/**
 * Validates a token against a booking_guest id. Returns true only if
 * the signature matches and the token hasn't expired.
 *
 * Constant-time comparison via `timingSafeEqual` to keep token-guess
 * attacks from learning byte positions through response timing.
 */
export function validateBookingGuestToken(
  bookingGuestId: string,
  token: string,
): boolean {
  if (!SECRET) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [random, timestamp, sig] = parts;
  if (!random || !timestamp || !sig) return false;
  const ts = parseInt(timestamp, 10);
  if (isNaN(ts) || Date.now() - ts > TOKEN_TTL_MS) return false;

  const expected = createHmac("sha256", SECRET)
    .update(`${bookingGuestId}:${random}:${timestamp}`)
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
