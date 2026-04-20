import twilio from "twilio";

/**
 * Lazily-instantiated Twilio client. Returns null if env vars are missing,
 * matching the pattern used by getStripe(). Lets the app run in dev without
 * Twilio configured — phone OTP gracefully degrades.
 */

let cached: twilio.Twilio | null | undefined;

export function getTwilio(): twilio.Twilio | null {
  if (cached !== undefined) return cached;
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) {
    cached = null;
    return null;
  }
  cached = twilio(sid, token);
  return cached;
}

export function getVerifyServiceSid(): string | null {
  return process.env.TWILIO_VERIFY_SERVICE_SID || null;
}
