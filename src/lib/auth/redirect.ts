/**
 * Only allow same-origin paths starting with a single "/". Reject
 * "//evil.com" protocol-relative targets, anything with a scheme
 * (https://evil.com/x, javascript:..., data:...), and Windows-style
 * backslashes that some browsers/middlewares normalize to forward
 * slashes during routing.
 *
 * The URL parser is used to canonicalise paths (resolving /../) and
 * to detect cross-origin redirects — when `raw` is an absolute URL,
 * `new URL(raw, base)` ignores the base entirely and returns a URL
 * with the raw scheme/host. Comparing `url.origin` to the synthetic
 * base origin catches that case.
 */
const SELF_ORIGIN = "http://self";

export function safeRedirectTarget(
  raw: string | null | undefined,
  fallback = "/manager/home"
): string {
  if (!raw || typeof raw !== "string") return fallback;
  // Reject backslashes (Windows-normalize tricks) on the raw input
  // before any decoding step — `new URL` will otherwise rewrite them.
  if (raw.includes("\\")) return fallback;

  // Decode first so /%2f%2fevil.com is caught the same as //evil.com.
  // Also catches the same trick after URL canonicalisation below.
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return fallback;
  }
  if (decoded.includes("\\")) return fallback;

  // Parse against a synthetic base. If `decoded` is an absolute URL or
  // a scheme-relative target the result will have a non-self origin,
  // which we reject. Path-only inputs canonicalise fine here (..
  // segments resolved, %2f → /, etc).
  let url: URL;
  try {
    url = new URL(decoded, SELF_ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== SELF_ORIGIN) return fallback;

  const pathname = url.pathname;
  if (!pathname.startsWith("/") || pathname.startsWith("//")) return fallback;
  if (pathname.includes("..")) return fallback;
  return pathname;
}
