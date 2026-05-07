export function parseInternalEmails(raw = process.env.BEDLY_INTERNAL_EMAILS || "") {
  return raw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isInternalEmail(email: string | null | undefined, allowed = parseInternalEmails()) {
  const normalized = email?.trim().toLowerCase();
  return Boolean(normalized && allowed.includes(normalized));
}
