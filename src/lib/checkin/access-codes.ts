export interface AccessInfo {
  code: string;
  instructions: string;
}
export type AccessMode = "shared" | "per_unit";

export interface UnitInput {
  roomId: string;
  code: string;
  instructions: string;
}

export interface RoomAccessRow {
  id: string;
  access_info: { code?: string | null; instructions?: string | null } | null;
}

export interface AccessWrite {
  propertyAccessInfo: AccessInfo | null;
  roomUpdates: Array<{ roomId: string; accessInfo: AccessInfo | null }>;
}

/** Empty code AND empty instructions → null (no access info). */
function normalize(code: string, instructions: string): AccessInfo | null {
  const c = code.trim();
  const i = instructions.trim();
  return c || i ? { code: c, instructions: i } : null;
}

/**
 * Decide whether the property currently uses one shared code or a code per
 * unit. Property code wins (single source of truth invariant); else a room
 * code implies per_unit; else default to shared (empty).
 */
export function inferAccessMode(
  propertyAccessInfo: { code?: string | null; instructions?: string | null } | null,
  rooms: RoomAccessRow[],
): AccessMode {
  if (propertyAccessInfo?.code || propertyAccessInfo?.instructions) return "shared";
  if (rooms.some((r) => r.access_info?.code || r.access_info?.instructions)) return "per_unit";
  return "shared";
}

/**
 * Compute the atomic write for the chosen mode, enforcing the single-source-of-
 * truth invariant: shared → property set + every unit cleared; per_unit →
 * property null + each unit's own value (empty unit → null).
 */
export function buildAccessWrite(
  mode: AccessMode,
  shared: AccessInfo,
  units: UnitInput[],
): AccessWrite {
  if (mode === "shared") {
    return {
      propertyAccessInfo: normalize(shared.code, shared.instructions),
      roomUpdates: units.map((u) => ({ roomId: u.roomId, accessInfo: null })),
    };
  }
  return {
    propertyAccessInfo: null,
    roomUpdates: units.map((u) => ({
      roomId: u.roomId,
      accessInfo: normalize(u.code, u.instructions),
    })),
  };
}
