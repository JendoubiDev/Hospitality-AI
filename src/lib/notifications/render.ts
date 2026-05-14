import { DEFAULT_TEMPLATES } from "./templates";
import type {
  NotificationLang,
  NotificationVariables,
  RenderedNotification,
  TemplateKey,
} from "./types";

/**
 * Replace all {{variableName}} placeholders with values from vars.
 * Unknown placeholders collapse to an empty string.
 */
function interpolate(template: string, vars: NotificationVariables): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const val = (vars as unknown as Record<string, unknown>)[key];
    return val != null ? String(val) : "";
  });
}

/**
 * Escape a string for safe embedding in an HTML attribute or text node.
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Convert a plain-text body (newline-separated) into branded HTML paragraphs.
 * Lines that look like URLs are rendered as anchor tags styled in Bedly pink.
 */
function buildEmailHtml(opts: {
  subject: string;
  bodyText: string;
  propertyName: string;
}): string {
  const urlPattern = /^https?:\/\/\S+$/;

  const paragraphs = opts.bodyText
    .split("\n")
    .map((line) => {
      if (!line.trim()) {
        return `<p style="margin:0 0 8px">&nbsp;</p>`;
      }
      if (urlPattern.test(line.trim())) {
        const safe = escapeHtml(line.trim());
        return `<p style="margin:0 0 12px"><a href="${safe}" style="color:#FF385C;text-decoration:underline;font-size:15px;line-height:1.6;word-break:break-all">${safe}</a></p>`;
      }
      return `<p style="margin:0 0 12px;color:#333333;font-size:15px;line-height:1.6">${escapeHtml(line)}</p>`;
    })
    .join("");

  const safeProp = escapeHtml(opts.propertyName);
  const safeSubject = escapeHtml(opts.subject);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${safeSubject}</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">

    <!-- Header -->
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:22px;font-weight:800;color:#1a1a1a;margin:0">${safeProp}</h1>
    </div>

    <!-- Card -->
    <div style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <!-- Accent bar -->
      <div style="background:#FF385C;height:4px"></div>

      <!-- Body -->
      <div style="padding:32px 28px">
        ${paragraphs}
      </div>
    </div>

    <!-- Footer -->
    <div style="text-align:center;margin-top:24px;font-size:12px;color:#9ca3af">
      <p style="margin:0">${safeProp} &middot; Powered by <a href="https://bedly.io" style="color:#9ca3af">Bedly</a></p>
    </div>

  </div>
</body>
</html>`;
}

/**
 * Render a notification template into subject, HTML, and plain-text output.
 *
 * Falls back to English ("en") if the requested language has no template for
 * the given key — this should only happen if a custom template table is
 * missing entries.
 *
 * @example
 * const { subject, html, text } = renderNotification("pre_arrival_t3", "it", {
 *   guestName: "Lucia",
 *   propertyName: "Casa Galati",
 *   bookingRef: "BED-0042",
 *   checkIn: "25 June 2026",
 *   checkOut: "28 June 2026",
 *   nights: 3,
 *   manifestLink: "https://bedly.io/stay/abc123",
 * });
 */
export function renderNotification(
  key: TemplateKey,
  lang: NotificationLang,
  vars: NotificationVariables
): RenderedNotification {
  const langTemplates = DEFAULT_TEMPLATES[key];
  const template = langTemplates[lang] ?? langTemplates["en"];

  const subject = interpolate(template.subject, vars);
  const text = interpolate(template.body, vars);
  const html = buildEmailHtml({
    subject,
    bodyText: text,
    propertyName: vars.propertyName,
  });

  return { subject, html, text };
}
