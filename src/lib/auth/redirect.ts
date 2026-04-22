/**
 * Only allow same-origin paths starting with a single "/". Reject "//evil.com"
 * protocol-relative targets and anything with a scheme. Falls back to the
 * default dashboard if the param is missing or unsafe.
 */
export function safeRedirectTarget(
  raw: string | null | undefined,
  fallback = "/manager/home"
): string {
  if (!raw || typeof raw !== "string") return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (raw.includes("\\")) return fallback;
  return raw;
}
