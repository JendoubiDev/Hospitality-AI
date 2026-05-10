import {
  AUTH_COPY,
  type AuthEmailType,
  type AuthLocale,
  normalizeAuthLocale,
} from "./auth-locales";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Renders a transactional auth email (subject + HTML body) for the given
 * locale and email type. Token is embedded literally — Supabase generates
 * a 6-digit OTP we surface verbatim in the body.
 */
export function renderAuthEmail(input: {
  type: AuthEmailType;
  locale: string | null | undefined;
  token: string;
}): { subject: string; html: string; locale: AuthLocale } {
  const locale = normalizeAuthLocale(input.locale);
  const copy = AUTH_COPY[input.type][locale];
  const subject = copy.subject.replace("{token}", input.token);
  const tokenSafe = escapeHtml(input.token);

  const html = `<!DOCTYPE html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;">
<table width="100%" cellpadding="0" cellspacing="0" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1a1a1a;background:#ffffff;">
<tr><td>
<h2 style="font-size:22px;font-weight:700;margin:0 0 16px;">${escapeHtml(copy.heading)}</h2>
<p style="font-size:15px;line-height:1.6;margin:0 0 24px;">${escapeHtml(copy.body)}</p>
<p style="font-size:36px;letter-spacing:8px;font-weight:700;font-family:'SF Mono',Menlo,monospace;padding:20px;background:#f5f5f5;text-align:center;border-radius:12px;margin:0 0 24px;">${tokenSafe}</p>
<p style="font-size:14px;color:#666;line-height:1.6;margin:0 0 8px;">${escapeHtml(copy.expiry)}</p>
<p style="font-size:14px;color:#666;line-height:1.6;margin:0 0 24px;">${escapeHtml(copy.ignore)}</p>
<hr style="border:0;border-top:1px solid #e5e5e5;margin:24px 0;">
<p style="color:#999;font-size:12px;margin:0;">${escapeHtml(copy.footer)}<br/><a href="https://bedly.io" style="color:#999;">bedly.io</a></p>
</td></tr>
</table>
</body>
</html>`;

  return { subject, html, locale };
}
