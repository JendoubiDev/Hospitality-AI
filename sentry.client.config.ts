import * as Sentry from "@sentry/nextjs";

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
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 1.0,
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
  enabled: process.env.NODE_ENV === "production",
  beforeSend: scrubPii,
});
