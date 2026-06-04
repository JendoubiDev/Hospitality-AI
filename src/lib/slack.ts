import { findPilotHost, type PilotHost } from "./pilot-hosts";

export type SlackMessageType =
  | "booking"
  | "signup"
  | "partner"
  | "error"
  | "payment"
  | "info";

const EMOJI: Record<SlackMessageType, string> = {
  booking: "📅",
  signup: "👤",
  partner: "🤝",
  error: "🚨",
  payment: "💳",
  info: "ℹ️",
};

function postToWebhook(webhookUrl: string, message: string, type: SlackMessageType): void {
  const payload = {
    text: `${EMOJI[type]} *[${type.toUpperCase()}]* ${message}`,
  };
  fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => {});
}

/**
 * Send a notification to the default Slack channel via webhook.
 * Non-blocking — errors are silently ignored so Slack never breaks the main flow.
 */
export function notifySlack(message: string, type: SlackMessageType = "info"): void {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return;
  postToWebhook(webhookUrl, message, type);
}

/**
 * Route a notification to a pilot host's dedicated Slack channel.
 *
 * Lookup precedence: ownerId → propertyId → fallback to default `SLACK_WEBHOOK_URL`.
 * If a host matches but their per-host env var is unset, falls back too — this
 * lets us flip per-host routing on/off in Vercel without code changes.
 *
 * Returns the pilot host that was matched (or null), so callers can log/audit.
 */
export function notifySlackForHost(
  args: { ownerId?: string | null; propertyId?: string | null },
  message: string,
  type: SlackMessageType = "info",
): PilotHost | null {
  const host = findPilotHost(args);
  const hostWebhook = host ? process.env[host.webhookEnvVar] : undefined;
  const fallback = process.env.SLACK_WEBHOOK_URL;
  const webhookUrl = hostWebhook || fallback;
  if (!webhookUrl) return host;

  const prefix = host ? `[#pilot-${host.slug}] ` : "";
  postToWebhook(webhookUrl, `${prefix}${message}`, type);
  return host;
}

/**
 * Thin helper used by server-side modules that only know the propertyId.
 * Resolves the per-host pilot webhook via `notifySlackForHost` and falls back
 * to the generic `SLACK_WEBHOOK_URL`. Returns void — call sites don't need the
 * matched host object.
 */
export async function sendSlackForProperty(
  propertyId: string,
  text: string,
  type: SlackMessageType = "info",
): Promise<void> {
  notifySlackForHost({ propertyId }, text, type);
}
