import { createAdminClient } from "@/lib/supabase/admin";

type AuditAction =
  | "login"
  | "logout"
  | "booking.create"
  | "booking.update"
  | "booking.cancel"
  | "room.create"
  | "room.update"
  | "room.delete"
  | "guest.create"
  | "team.invite"
  | "team.remove"
  | "settings.update"
  | "payment.received"
  | "export.csv"
  | "guest.erase"
  | "account.delete"
  | "admin.issue_magic_link"
  | "billing.migrate";

interface AuditEntry {
  action: AuditAction;
  userId?: string;
  resourceId?: string;
  resourceType?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
}

/**
 * Log an auditable action. Non-blocking — errors are silently ignored
 * so audit logging never breaks the main flow.
 */
export function auditLog(entry: AuditEntry): void {
  try {
    const supabase = createAdminClient();
    Promise.resolve(
      supabase
        .from("audit_logs")
        .insert({
          action: entry.action,
          user_id: entry.userId || null,
          resource_id: entry.resourceId || null,
          resource_type: entry.resourceType || null,
          metadata: entry.metadata || {},
          ip: entry.ip || null,
          created_at: new Date().toISOString(),
        })
    ).catch(() => {});
  } catch {
    // Never throw from audit logging
  }
}
