import * as Sentry from "@sentry/nextjs";
import { tagRequestId } from "@/lib/observability/sentry-request-id";

// H-07: Scrub PII (email, phone) from all events before sending to Sentry
function scrubPii(event: Sentry.ErrorEvent): Sentry.ErrorEvent {
  try {
    const text = JSON.stringify(event);
    const scrubbed = text
      .replace(/[\w.+%-]+@[\w.-]+\.[a-zA-Z]{2,}/g, "[email]")
      .replace(/\+?[\d\s\-().]{7,20}/g, "[phone]");
    return JSON.parse(scrubbed) as Sentry.ErrorEvent;
  } catch {
    return event;
  }
}

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.1,
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
  enabled: process.env.NODE_ENV === "production",
  // E-7: tag every event with the request-id, then scrub PII (H-07).
  beforeSend: (event) => scrubPii(tagRequestId(event)),
});
