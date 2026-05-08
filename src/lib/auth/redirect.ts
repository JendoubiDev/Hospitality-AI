export function safeRedirectTarget(
  raw: string | null | undefined,
  fallback = "/manager/home"
): string {
  if (!raw || typeof raw !== "string") return fallback;
  // Decode first so /%2f%2fevil.com is caught the same as //evil.com
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return fallback;
  }
  // Normalise via URL to resolve /../../ traversal and canonicalise the path
  let pathname: string;
  try {
    pathname = new URL(decoded, "http://self").pathname;
  } catch {
    return fallback;
  }
  if (!pathname.startsWith("/") || pathname.startsWith("//")) return fallback;
  if (pathname.includes("..")) return fallback;
  return pathname;
}
