import { Resend } from "resend";

// Surface the missing key loudly — silent fallback to `null` makes
// "no email arrived" debugging painful (logs show nothing, Resend shows
// nothing, and the user has no signal that RESEND_API_KEY is missing).
if (!process.env.RESEND_API_KEY) {
  console.warn("[email] RESEND_API_KEY not set — all transactional emails will be skipped.");
}

export const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;
