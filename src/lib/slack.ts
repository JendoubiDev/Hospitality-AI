/**
 * Send a notification to Slack via webhook.
 * Non-blocking — errors are silently ignored so Slack never breaks the main flow.
 */
export function notifySlack(message: string, type: "booking" | "signup" | "partner" | "error" | "payment" | "info" = "info"): void {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return;

  const emoji: Record<string, string> = {
    booking: "📅",
    signup: "👤",
    partner: "🤝",
    error: "🚨",
    payment: "💳",
    info: "ℹ️",
  };

  const payload = {
    text: `${emoji[type] || "ℹ️"} *[${type.toUpperCase()}]* ${message}`,
  };

  fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => {});
}
