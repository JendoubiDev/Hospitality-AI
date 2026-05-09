export function parseInternalEmails(raw = process.env.BEDLY_INTERNAL_EMAILS || "") {
  return raw
    .split(",")
    .map((email) => normalizeEmail(email))
    .filter(Boolean);
}

// Strip gmail plus-tags so `giuseppe+test@gmail.com` matches an allowlist
// entry of `giuseppe@gmail.com`. Gmail collapses these to the same inbox so
// developers can use +tags to test signup flows without each variant
// burning its own rate-limit bucket. Also collapses gmail.com / googlemail.com
// dot-tricks: `j.smith@gmail.com` == `jsmith@gmail.com`.
export function normalizeEmail(email: string | null | undefined): string {
  // Defensive cleanup for env-var values that arrive with quote characters or
  // a literal \n suffix (Vercel UI sometimes encodes trailing newlines as the
  // two characters `\` and `n` rather than a real newline, which `.trim()`
  // does not remove). Belt-and-braces — the right value should be a bare
  // email, but env-var hygiene drifts and breaks this allowlist silently.
  const raw =
    email
      ?.replace(/\\n$/g, "")
      .replace(/^["']+|["']+$/g, "")
      .trim()
      .toLowerCase() ?? "";
  if (!raw) return "";
  const atIdx = raw.lastIndexOf("@");
  if (atIdx === -1) return raw;
  let local = raw.slice(0, atIdx);
  const domain = raw.slice(atIdx + 1);
  const plusIdx = local.indexOf("+");
  if (plusIdx !== -1) local = local.slice(0, plusIdx);
  if (domain === "gmail.com" || domain === "googlemail.com") {
    local = local.replace(/\./g, "");
  }
  return `${local}@${domain}`;
}

export function isInternalEmail(email: string | null | undefined, allowed = parseInternalEmails()) {
  const normalized = normalizeEmail(email);
  return Boolean(normalized && allowed.includes(normalized));
}
