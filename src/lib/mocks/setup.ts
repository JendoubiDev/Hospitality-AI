import { z } from "zod";
import { setupSchemaV2 } from "@/lib/validations";

/**
 * Mock submit for the setup-v2 wizard. Mirrors the future
 * `src/lib/api/setup.ts` (owner: @alijendoubi) so pages can swap the import
 * at integration time without further changes.
 *
 * Payload shape is the Zod-inferred type of `setupSchemaV2`, which is a
 * discriminated union on `bookingModel`.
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
  await new Promise((r) => setTimeout(r, 400));

  // Validate client-side against the same schema the BE will use — catches
  // shape errors in dev before the real endpoint ever sees them.
  const parsed = setupSchemaV2.safeParse(payload);
  if (!parsed.success) {
    throw new Error(`Invalid payload: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
  }

  return {
    success: true,
    propertyId: `mock-property-${Date.now().toString(36)}`,
    emailSent: true,
  };
}
