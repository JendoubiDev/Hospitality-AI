import { beforeEach, describe, expect, it, vi } from "vitest";

const propertyA = "11111111-1111-4111-8111-111111111111";
const propertyB = "22222222-2222-4222-8222-222222222222";
const roomId = "33333333-3333-4333-8333-333333333333";

let ownedIds: string[];
let roomPropertyId: string;
let updatePayload: Record<string, unknown> | null;
let deleteCalled: boolean;
let eqCalls: Array<[string, unknown]>;
let inCalls: Array<[string, unknown]>;

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(() =>
    Promise.resolve({
      auth: {
        getUser: () => Promise.resolve({ data: { user: { id: "user_1" } } }),
      },
      from: () => makeBuilder(),
    })
  ),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: () => makeBuilder(),
  })),
}));

vi.mock("@/lib/supabase/get-property-id", () => ({
  getProperty: vi.fn(() =>
    Promise.resolve({
      id: propertyA,
      name: "Villa A",
      address: "",
      settings: { plan: "business" },
      plan: "business",
    })
  ),
  getOwnedPropertyIds: vi.fn(() => Promise.resolve(ownedIds)),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

function makeBuilder() {
  const builder: Record<string, unknown> = {
    select: () => builder,
    eq: (column: string, value: unknown) => {
      eqCalls.push([column, value]);
      return builder;
    },
    in: (column: string, value: unknown) => {
      inCalls.push([column, value]);
      return builder;
    },
    update: (payload: Record<string, unknown>) => {
      updatePayload = payload;
      return builder;
    },
    delete: () => {
      deleteCalled = true;
      return builder;
    },
    maybeSingle: () =>
      Promise.resolve({
        data: ownedIds.includes(roomPropertyId) ? { property_id: roomPropertyId } : null,
        error: null,
      }),
    then: (onFulfilled: (value: unknown) => unknown) =>
      Promise.resolve({ data: null, error: null }).then(onFulfilled),
  };
  return builder;
}

const { updateRoom, deleteRoom } = await import("../rooms");

beforeEach(() => {
  ownedIds = [propertyA, propertyB];
  roomPropertyId = propertyB;
  updatePayload = null;
  deleteCalled = false;
  eqCalls = [];
  inCalls = [];
});

function roomForm() {
  const form = new FormData();
  form.set("name", "Suite");
  form.set("type", "Double");
  form.set("price", "120");
  form.set("max_guests", "2");
  form.set("size_sqm", "30");
  form.set("amenities", "Wi-Fi, A/C");
  form.set("description", "Nice room");
  form.set("emoji", "B");
  return form;
}

describe("room actions multi-property ownership", () => {
  it("updates a room in any owned property, not only the active cookie property", async () => {
    const res = await updateRoom(roomId, roomForm());

    expect(res).toEqual({ success: true });
    expect(inCalls).toContainEqual(["property_id", [propertyA, propertyB]]);
    expect(eqCalls).toContainEqual(["id", roomId]);
    expect(eqCalls).toContainEqual(["property_id", propertyB]);
    expect(updatePayload).toMatchObject({ name: "Suite", price: 120 });
  });

  it("persists the photos array in the submitted order", async () => {
    const form = roomForm();
    const ordered = ["https://cdn/c.jpg", "https://cdn/a.jpg", "https://cdn/b.jpg"];
    form.set("photos", JSON.stringify(ordered));

    const res = await updateRoom(roomId, form);

    expect(res).toEqual({ success: true });
    expect(updatePayload?.photos).toEqual(ordered);
  });

  it("leaves photos untouched when the field is absent", async () => {
    await updateRoom(roomId, roomForm());
    expect(updatePayload).not.toHaveProperty("photos");
  });

  it("does not delete a room outside the caller's owned properties", async () => {
    ownedIds = [propertyA];
    await expect(deleteRoom(roomId)).rejects.toThrow("Not authorized for this room");

    expect(deleteCalled).toBe(false);
  });
});
