import type { z } from "zod";
import type { setupSchemaV2 } from "@/lib/validations";

/**
 * Real API client for the setup-v2 wizard. Mirrors the signature of
 * `@/lib/mocks/setup` so the wizard swaps the import without further changes.
 *
 * Temporary shape adapter: the BE endpoint `/api/setup` still accepts the v1
 * schema (propertyName + rooms[] + extras[]). This wrapper accepts a v2
 * discriminated-union payload and flattens it:
 *   - `room_by_room` → pass rooms[] through unchanged.
 *   - `entire_unit`  → emit a single synthetic room ("Entire place") so the
 *                      existing rooms insert + booking widget keep working.
 *
 * Once Ali adds native v2 handling + property_type/booking_model columns to
 * the `properties` table, this file can forward the raw v2 payload and the
 * flatten step goes away.
 */

export type SetupV2Payload = z.infer<typeof setupSchemaV2>;

export type SubmitSetupResponse = {
  success: true;
  propertyId: string;
  emailSent: boolean;
};

type V1Room = {
  name: string;
  type: string;
  price: number | string;
  maxGuests?: number | string;
  sizeSqm?: number | string;
  amenities?: string;
  description?: string;
  photos?: string[];
};

type V1Extra = {
  name: string;
  price: number | string;
  unit: string;
  icon?: string;
};

type V1Payload = {
  propertyName: string;
  address: string;
  description?: string;
  rooms: V1Room[];
  extras: V1Extra[];
};

function flattenToV1(payload: SetupV2Payload): V1Payload {
  const base = {
    propertyName: payload.propertyName,
    address: payload.address,
    description: payload.description ?? "",
    extras: payload.extras.map((e) => ({
      name: e.name,
      price: e.price,
      unit: e.unit,
      icon: e.icon,
    })),
  };

  if (payload.bookingModel === "entire_unit") {
    const u = payload.unit;
    return {
      ...base,
      rooms: [
        {
          name: u.name,
          type: "Entire place",
          price: u.pricePerNight,
          maxGuests: u.maxGuests,
          sizeSqm: u.sizeSqm,
          amenities: u.amenities.join(", "),
          description: u.description ?? "",
          photos: u.photos ?? [],
        },
      ],
    };
  }

  return {
    ...base,
    rooms: payload.rooms.map((r) => ({
      name: r.name,
      type: r.type,
      price: r.price,
      maxGuests: r.maxGuests,
      sizeSqm: r.sizeSqm,
      amenities: r.amenities ?? "",
      description: r.description,
      photos: r.photos ?? [],
    })),
  };
}

export async function submitSetup(
  payload: SetupV2Payload
): Promise<SubmitSetupResponse> {
  const body = flattenToV1(payload);
  const res = await fetch("/api/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `Setup failed: ${res.status}`);
  }
  return (await res.json()) as SubmitSetupResponse;
}
