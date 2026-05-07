import { beforeEach, describe, it, expect, vi } from "vitest";

type HostProfile = { user_id: string; handle: string };

const db = vi.hoisted(() => ({
  rows: [] as HostProfile[],
  insertErrors: [] as Array<{ code?: string; message?: string }>,
  inserts: [] as HostProfile[],
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table !== "host_profiles") throw new Error(`Unexpected table: ${table}`);
      let filter: { column: string; value: string } | null = null;
      const builder = {
        select: () => builder,
        eq: (column: string, value: string) => {
          filter = { column, value };
          return builder;
        },
        maybeSingle: async () => ({
          data: filter
            ? db.rows.find((row) => row[filter!.column as keyof HostProfile] === filter!.value) ?? null
            : null,
          error: null,
        }),
        insert: async (payload: HostProfile) => {
          db.inserts.push(payload);
          const queuedError = db.insertErrors.shift();
          if (queuedError) return { error: queuedError };
          if (db.rows.some((row) => row.user_id === payload.user_id || row.handle === payload.handle)) {
            return { error: { code: "23505", message: "duplicate key value violates unique constraint" } };
          }
          db.rows.push(payload);
          return { error: null };
        },
      };
      return builder;
    },
  }),
}));

import {
  slugify,
  deriveBaseHandle,
  validateHandle,
  HANDLE_REGEX,
  ensureHostHandle,
} from "../generate";
import { isReserved } from "../reserved";

beforeEach(() => {
  db.rows.length = 0;
  db.insertErrors.length = 0;
  db.inserts.length = 0;
});

describe("slugify", () => {
  it("converts spaces to hyphens and lowercases", () => {
    expect(slugify("Casa Galati")).toBe("casa-galati");
  });
  it("strips punctuation and collapses multiple separators", () => {
    expect(slugify("Villa Rosa & Co.!")).toBe("villa-rosa-co");
  });
  it("strips leading and trailing hyphens", () => {
    expect(slugify("--abc--")).toBe("abc");
  });
  it("caps at 30 characters", () => {
    const out = slugify("a".repeat(80));
    expect(out.length).toBeLessThanOrEqual(30);
  });
  it("strips diacritics", () => {
    expect(slugify("Pâté Café")).toBe("pate-cafe");
  });
});

describe("deriveBaseHandle", () => {
  it("prefers property name when at least 4 chars after slugifying", () => {
    expect(deriveBaseHandle({ email: "g@x.com", propertyName: "Casa Galati" })).toBe("casa-galati");
  });
  it("falls back to email local part when property name too short", () => {
    expect(deriveBaseHandle({ email: "giuseppe@bedly.io", propertyName: "ab" })).toBe("giuseppe");
  });
  it("pads short results with 'host'", () => {
    expect(deriveBaseHandle({ email: "x@y.com" })).toBe("xhost");
  });
  it("works with no property name", () => {
    expect(deriveBaseHandle({ email: "longname@bedly.io" })).toBe("longname");
  });
});

describe("validateHandle", () => {
  it("accepts valid handles", () => {
    expect(validateHandle("casa-galati")).toEqual({ valid: true });
    expect(validateHandle("abcd")).toEqual({ valid: true });
    expect(validateHandle("a-b-c-1234567890")).toEqual({ valid: true });
  });
  it("rejects too short", () => {
    expect(validateHandle("abc")).toEqual({ valid: false, reason: "too_short" });
  });
  it("rejects too long", () => {
    expect(validateHandle("a".repeat(33))).toEqual({ valid: false, reason: "too_long" });
  });
  it("rejects uppercase", () => {
    expect(validateHandle("CasaGalati")).toEqual({ valid: false, reason: "invalid_chars" });
  });
  it("rejects leading hyphen", () => {
    expect(validateHandle("-casa")).toEqual({ valid: false, reason: "invalid_chars" });
  });
  it("rejects trailing hyphen", () => {
    expect(validateHandle("casa-")).toEqual({ valid: false, reason: "invalid_chars" });
  });
  it("rejects underscores", () => {
    expect(validateHandle("casa_galati")).toEqual({ valid: false, reason: "invalid_chars" });
  });
  it("rejects reserved words", () => {
    expect(validateHandle("admin")).toEqual({ valid: false, reason: "reserved" });
    expect(validateHandle("setup")).toEqual({ valid: false, reason: "reserved" });
    expect(validateHandle("manager")).toEqual({ valid: false, reason: "reserved" });
  });
});

describe("HANDLE_REGEX", () => {
  it("matches known good handles", () => {
    expect(HANDLE_REGEX.test("casa-galati")).toBe(true);
    expect(HANDLE_REGEX.test("nadia2")).toBe(true);
  });
  it("rejects edge cases", () => {
    expect(HANDLE_REGEX.test("")).toBe(false);
    expect(HANDLE_REGEX.test("ab")).toBe(false);
    expect(HANDLE_REGEX.test("a".repeat(33))).toBe(false);
    expect(HANDLE_REGEX.test("-abc")).toBe(false);
    expect(HANDLE_REGEX.test("abc-")).toBe(false);
    expect(HANDLE_REGEX.test("ab cd")).toBe(false);
  });
});

describe("isReserved", () => {
  it("blocks Bedly route names", () => {
    expect(isReserved("admin")).toBe(true);
    expect(isReserved("api")).toBe(true);
    expect(isReserved("manager")).toBe(true);
    expect(isReserved("h")).toBe(true);
  });
  it("blocks supported locale codes", () => {
    expect(isReserved("en")).toBe(true);
    expect(isReserved("it")).toBe(true);
    expect(isReserved("de")).toBe(true);
    expect(isReserved("fr")).toBe(true);
  });
  it("is case-insensitive", () => {
    expect(isReserved("ADMIN")).toBe(true);
    expect(isReserved("Admin")).toBe(true);
  });
  it("allows unrelated handles", () => {
    expect(isReserved("casa-galati")).toBe(false);
    expect(isReserved("nadia")).toBe(false);
  });
});

describe("ensureHostHandle", () => {
  it("returns an existing handle without inserting", async () => {
    db.rows.push({ user_id: "u1", handle: "casa-galati" });

    await expect(
      ensureHostHandle("u1", { email: "nadia@example.com", propertyName: "Casa Galati" }),
    ).resolves.toBe("casa-galati");

    expect(db.inserts).toHaveLength(0);
  });

  it("inserts the base handle when it is free", async () => {
    await expect(
      ensureHostHandle("u1", { email: "nadia@example.com", propertyName: "Casa Galati" }),
    ).resolves.toBe("casa-galati");

    expect(db.rows).toContainEqual({ user_id: "u1", handle: "casa-galati" });
  });

  it("retries with a suffix when the base handle is taken by another user", async () => {
    db.rows.push({ user_id: "other", handle: "casa-galati" });

    await expect(
      ensureHostHandle("u1", { email: "nadia@example.com", propertyName: "Casa Galati" }),
    ).resolves.toBe("casa-galati-2");

    expect(db.inserts.map((row) => row.handle)).toEqual(["casa-galati", "casa-galati-2"]);
  });

  it("keeps advancing suffixes through repeated handle conflicts", async () => {
    db.rows.push(
      { user_id: "other-1", handle: "casa-galati" },
      { user_id: "other-2", handle: "casa-galati-2" },
    );

    await expect(
      ensureHostHandle("u1", { email: "nadia@example.com", propertyName: "Casa Galati" }),
    ).resolves.toBe("casa-galati-3");
  });

  it("preserves same-user idempotency when a concurrent insert wins first", async () => {
    db.insertErrors.push({ code: "23505", message: "duplicate user_id" });
    const insertSpy = vi.spyOn(db.inserts, "push").mockImplementationOnce((payload) => {
      Array.prototype.push.call(db.inserts, payload);
      db.rows.push(payload);
      return db.inserts.length;
    });

    await expect(
      ensureHostHandle("u1", { email: "nadia@example.com", propertyName: "Casa Galati" }),
    ).resolves.toBe("casa-galati");

    insertSpy.mockRestore();
    expect(db.inserts.map((row) => row.handle)).toEqual(["casa-galati"]);
  });

  it("throws non-unique insert errors", async () => {
    db.insertErrors.push({ code: "42501", message: "permission denied" });

    await expect(
      ensureHostHandle("u1", { email: "nadia@example.com", propertyName: "Casa Galati" }),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("keeps suffixed handles within the 32-character limit", async () => {
    const base = "a".repeat(30);
    db.rows.push({ user_id: "other", handle: base });

    const handle = await ensureHostHandle("u1", {
      email: "nadia@example.com",
      propertyName: base,
    });

    expect(handle).toBe(`${"a".repeat(28)}-2`);
    expect(handle.length).toBeLessThanOrEqual(32);
  });
});
