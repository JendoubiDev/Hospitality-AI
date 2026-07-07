/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from "vitest";
import { writeOwnerSubscriptionState } from "../owner-subscription-state";

function adminMock(properties: { id: string; settings: Record<string, unknown> }[]) {
  const updates: any[] = [];
  const admin = {
    from: () => ({
      select: () => ({
        eq: () => Promise.resolve({ data: properties }),   // by owner_user_id column
        contains: () => Promise.resolve({ data: [] }),      // by settings.owner_user_id (legacy)
      }),
      update: (patch: any) => ({ eq: (_c: string, id: string) => { updates.push({ id, patch }); return Promise.resolve({ error: null }); } }),
    }),
  } as any;
  return { admin, updates };
}

describe("writeOwnerSubscriptionState", () => {
  it("writes columns + merges settings across all owned properties", async () => {
    const { admin, updates } = adminMock([{ id: "p1", settings: { foo: 1 } }]);
    await writeOwnerSubscriptionState(admin, "owner1", {
      settingsPatch: { plan: "pro", billing_model: "per_unit" },
      columnPatch: { plan: "pro", billing_model: "per_unit" },
    });
    expect(updates).toHaveLength(1);
    expect(updates[0].patch.plan).toBe("pro");
    expect(updates[0].patch.billing_model).toBe("per_unit");
    expect(updates[0].patch.settings).toEqual({ foo: 1, plan: "pro", billing_model: "per_unit" });
  });

  it("no-ops (no throw) when the owner has no properties", async () => {
    const { admin, updates } = adminMock([]);
    await writeOwnerSubscriptionState(admin, "owner1", { settingsPatch: { plan: "free" } });
    expect(updates).toHaveLength(0);
  });
});
