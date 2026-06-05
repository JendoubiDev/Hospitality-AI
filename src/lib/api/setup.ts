import type { z } from "zod";
import type { setupSchemaV2 } from "@/lib/validations";

/**
 * Real API client for the setup-v2 wizard. Mirrors the signature of
 * `@/lib/mocks/setup` so the wizard swaps the import without further changes.
 *
 * The BE endpoint `/api/setup` now parses `setupSchemaV2` natively (#26):
 * property_type lands on the properties row directly (booking_model is
 * deprecated — unit semantics live on rooms.unit_kind, mig 097), and
 * the entire_unit vs room_by_room branching happens server-side. This
 * wrapper just forwards the raw payload — the previous flattenToV1 adapter
 * is gone.
 */

export type SetupV2Payload = z.infer<typeof setupSchemaV2>;

export type SubmitSetupResponse = {
  success: true;
  propertyId: string;
  emailSent: boolean;
};

export async function submitSetup(
  payload: SetupV2Payload
): Promise<SubmitSetupResponse> {
  const res = await fetch("/api/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `Setup failed: ${res.status}`);
  }
  return (await res.json()) as SubmitSetupResponse;
}
