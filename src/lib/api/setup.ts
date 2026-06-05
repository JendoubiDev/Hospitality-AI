import type { z } from "zod";
import type { setupSchemaV3 } from "@/lib/validations";

/**
 * Real API client for the setup-v3 wizard. Mirrors the signature of
 * `@/lib/mocks/setup` so the wizard swaps the import without further changes.
 *
 * The BE endpoint `/api/setup` parses `setupSchemaV3` (flat `units` array
 * with per-unit `unitKind`). property_type lands on the properties row
 * directly (booking_model is deprecated — unit semantics live on
 * rooms.unit_kind, mig 097). This wrapper just forwards the raw payload.
 */

export type SetupV3Payload = z.infer<typeof setupSchemaV3>;

export type SubmitSetupResponse = {
  success: true;
  propertyId: string;
  emailSent: boolean;
};

export async function submitSetup(
  payload: SetupV3Payload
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
