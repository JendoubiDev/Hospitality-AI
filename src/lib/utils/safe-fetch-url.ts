import { lookup } from "dns/promises";

const BLOCKED_HOSTS = new Set([
  "localhost",
  "0.0.0.0",
  "metadata.google.internal",
  "metadata",
  // Common cloud-provider metadata endpoints
  "169.254.169.254",
  "fd00:ec2::254",
]);

function isPrivateIp(ip: string): boolean {
  const lower = ip.toLowerCase();

  // Strip IPv6 brackets e.g. [::1]
  const stripped = lower.startsWith("[") && lower.endsWith("]") ? lower.slice(1, -1) : lower;

  // IPv4-mapped IPv6 ::ffff:a.b.c.d — recurse after extracting the v4 part
  const v4mapped = stripped.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (v4mapped) return isPrivateIp(v4mapped[1]);

  // Pure IPv6 private ranges
  if (stripped === "::1") return true;                 // loopback
  if (stripped.startsWith("fc") || stripped.startsWith("fd")) return true; // ULA
  if (stripped.startsWith("fe80")) return true;        // link-local

  // Decimal/octal/hex notation bypass (e.g. http://2130706433/ = 127.0.0.1)
  // Node's URL constructor normalises these on modern V8 — reject any hostname
  // that is a raw integer or hex string by attempting re-parse.
  if (/^(0x[\da-f]+|\d+)$/i.test(stripped)) return true;

  // IPv4 checks
  if (stripped.startsWith("0.")) return true;          // 0.0.0.0/8
  if (stripped.startsWith("127.")) return true;        // loopback
  if (stripped.startsWith("10.")) return true;         // RFC 1918
  if (stripped.startsWith("169.254.")) return true;    // link-local
  if (stripped.startsWith("192.168.")) return true;    // RFC 1918
  if (stripped.startsWith("172.")) {
    const second = parseInt(stripped.split(".")[1], 10);
    if (second >= 16 && second <= 31) return true;     // RFC 1918 172.16.0.0/12
  }
  // CGNAT 100.64.0.0/10 — used by cloud providers for internal LB health checks
  if (stripped.startsWith("100.")) {
    const second = parseInt(stripped.split(".")[1], 10);
    if (second >= 64 && second <= 127) return true;
  }
  if (stripped.startsWith("198.18.") || stripped.startsWith("198.19.")) return true; // benchmarking
  if (stripped.startsWith("240.") || stripped === "255.255.255.255") return true;    // reserved

  return false;
}

/**
 * Validates that `raw` is a reachable public URL and not a request to an
 * internal/private address. Returns the URL on success; throws on failure.
 *
 * DNS re-binding mitigation: the caller should use the returned `resolvedIp`
 * for the actual fetch (override the Host header) so the connection goes to
 * the IP we validated, not a fresh DNS resolution that could have changed.
 */
export async function assertExternalUrl(raw: string): Promise<{ url: URL; resolvedIp: string | null }> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http(s) URLs are allowed");
  }

  const host = url.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host)) throw new Error("Blocked host");

  // Reject bare IPv4 literals that might be decimal/octal/hex encoded
  if (/^(0x[\da-f]+|\d+)$/i.test(host)) throw new Error("Private/internal address blocked");

  // If host is already a dotted IP (or bracketed IPv6), check directly.
  const isIpLiteral = /^[\d.]+$/.test(host) || (host.startsWith("[") && host.endsWith("]"));
  if (isIpLiteral) {
    if (isPrivateIp(host)) throw new Error("Private/internal address blocked");
    return { url, resolvedIp: host };
  }

  // DNS resolution — collect all A/AAAA records and block if any is private.
  let resolvedIp: string | null = null;
  try {
    const addrs = await lookup(host, { all: true });
    for (const a of addrs) {
      if (isPrivateIp(a.address)) {
        throw new Error("Host resolves to private/internal address");
      }
    }
    // Use the first address for the caller's pinned-IP fetch.
    resolvedIp = addrs[0]?.address ?? null;
  } catch (err) {
    if (err instanceof Error && err.message.includes("private")) throw err;
    throw new Error("Could not resolve host");
  }

  return { url, resolvedIp };
}
