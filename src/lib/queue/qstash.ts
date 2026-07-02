import { Client, Receiver } from "@upstash/qstash";

/**
 * E-1 (audit): QStash-backed job queue. Crons stop doing all-tenant work in one
 * 300s-bounded invocation; instead they ENQUEUE one message per work-item and a
 * signed worker endpoint processes each with QStash's built-in retry + DLQ.
 *
 * Reusable across crons (ical-import first; charge-balances / access-info-send
 * to follow).
 */

let client: Client | null = null;
function getClient(): Client {
  if (!client) {
    const token = process.env.QSTASH_TOKEN;
    if (!token) throw new Error("QSTASH_TOKEN is not set");
    client = new Client({ token });
  }
  return client;
}

/**
 * Absolute base URL QStash calls back into. Prefer an explicit override, then
 * the stable public domain (durable across redeploys + DLQ retries), then the
 * per-deployment Vercel URL, then localhost. On staging this must resolve to the
 * staging host so QStash delivers to the deployment under test.
 */
function callbackBaseUrl(): string {
  const explicit = (process.env.QSTASH_CALLBACK_BASE_URL || process.env.NEXT_PUBLIC_APP_URL)?.replace(/\/$/, "");
  if (explicit) return explicit;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

/**
 * Publish a job to a worker endpoint. `workerPath` is app-relative, e.g.
 * "/api/queue/ical-import". `deduplicationId` (optional) collapses duplicate
 * enqueues within QStash's dedup window.
 */
export async function enqueue(
  workerPath: string,
  body: Record<string, unknown>,
  opts?: { retries?: number; deduplicationId?: string }
): Promise<void> {
  await getClient().publishJSON({
    url: `${callbackBaseUrl()}${workerPath}`,
    body,
    retries: opts?.retries ?? 3,
    ...(opts?.deduplicationId ? { deduplicationId: opts.deduplicationId } : {}),
  });
}

let receiver: Receiver | null = null;
function getReceiver(): Receiver | null {
  if (receiver) return receiver;
  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY;
  if (!currentSigningKey || !nextSigningKey) return null;
  receiver = new Receiver({ currentSigningKey, nextSigningKey });
  return receiver;
}

/**
 * Verify a QStash callback signature. Worker endpoints are public URLs, so this
 * is their ONLY auth boundary — reject anything unsigned or unverifiable. Reads
 * the raw request body (must be the exact bytes QStash signed).
 */
export async function verifyQStash(request: Request, rawBody: string): Promise<boolean> {
  const r = getReceiver();
  if (!r) {
    console.error("[qstash] signing keys not configured — rejecting worker request");
    return false;
  }
  const signature = request.headers.get("upstash-signature");
  if (!signature) return false;
  try {
    return await r.verify({ signature, body: rawBody });
  } catch {
    return false;
  }
}
