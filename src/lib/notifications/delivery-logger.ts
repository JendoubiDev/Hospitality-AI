import { createAdminClient } from "@/lib/supabase/admin";

export interface NotificationDeliveryLogInput {
  propertyId?: string | null;
  userId?: string | null;
  channel: "in_app" | "push" | "email" | "sms" | "whatsapp";
  category: string;
  recipient?: string | null;
  status: "queued" | "sent" | "failed" | "retrying" | "skipped";
  provider?: string | null;
  errorMessage?: string | null;
  attempt?: number;
  latencyMs?: number | null;
}

function canLogToDatabase() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function sanitize(value?: string | null) {
  if (!value) return null;
  return value.replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]").slice(0, 500);
}

export async function logNotificationDelivery(input: NotificationDeliveryLogInput): Promise<void> {
  const payload = {
    property_id: input.propertyId ?? null,
    user_id: input.userId ?? null,
    channel: input.channel,
    category: input.category,
    recipient: sanitize(input.recipient),
    status: input.status,
    provider: input.provider ?? null,
    error_message: sanitize(input.errorMessage),
    attempt: input.attempt ?? 1,
    latency_ms: input.latencyMs ?? null,
  };

  if (!canLogToDatabase()) {
    console.info("[notification-delivery]", payload);
    return;
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin.from("notification_delivery_logs").insert(payload);
    if (error) console.warn("[notification-delivery] log insert failed", error.message);
  } catch (err) {
    console.warn("[notification-delivery] log unavailable", err instanceof Error ? err.message : "unknown error");
  }
}
