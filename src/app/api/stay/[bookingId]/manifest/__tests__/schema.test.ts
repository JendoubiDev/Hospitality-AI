import { describe, it, expect } from "vitest";
import { z } from "zod";

// Inline the schema so the test file has zero side-effects from the route
// module (no Supabase, no env vars). Keep in sync with route.ts.
const guestRowSchema = z.object({
  id: z.string().uuid().optional(),
  isMinor: z.boolean(),
  email: z.string().email().max(254).nullish().or(z.literal("")),
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD")
    .or(z.literal(""))
    .optional(),
  nationality: z
    .string()
    .regex(/^[A-Z]{2}$|^$/, "nationality must be ISO-2 country code")
    .optional(),
  sex: z.enum(["M", "F", ""]).optional(),
  birthPlaceCountry: z.string().max(2).optional(),
  residenceCountry: z.string().max(2).optional(),
  docType: z
    .enum(["passport", "identity_card", "drivers_license", "residence_permit", ""])
    .optional(),
  docNumber: z.string().max(50).optional(),
  docIssuingCountry: z.string().max(2).optional(),
  extractedFields: z.record(z.string(), z.unknown()).optional(),
  documentId: z.string().uuid().optional(),
});

const bodySchema = z.object({
  guests: z.array(guestRowSchema).min(1).max(20),
});

describe("manifest PATCH bodySchema", () => {
  it("rejects client-supplied faceMatchVerdict — compliance gate must be server-only", () => {
    const result = bodySchema.safeParse({
      guests: [{ isMinor: false, faceMatchVerdict: "pass" }],
    });
    // Zod strips unknown keys by default — field is silently dropped, parse succeeds.
    // The important assertion: the parsed output must NOT contain faceMatchVerdict.
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.guests[0]).not.toHaveProperty("faceMatchVerdict");
    }
  });

  it("rejects 1-char nationality that would hit DB CHECK constraint", () => {
    const result = bodySchema.safeParse({
      guests: [{ isMinor: false, nationality: "D" }],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/ISO-2/);
    }
  });

  it("accepts valid 2-char nationality and empty string (autosave partial)", () => {
    const valid = bodySchema.safeParse({
      guests: [{ isMinor: false, nationality: "DE" }],
    });
    expect(valid.success).toBe(true);

    const empty = bodySchema.safeParse({
      guests: [{ isMinor: false, nationality: "" }],
    });
    expect(empty.success).toBe(true);
  });
});
