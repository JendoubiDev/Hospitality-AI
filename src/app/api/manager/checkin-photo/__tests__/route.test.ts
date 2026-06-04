import { it, expect, vi, beforeEach } from "vitest";
const requireAuth = vi.fn();
vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: () => requireAuth() }));
const getOwned = vi.fn();
vi.mock("@/lib/supabase/get-property-id", () => ({ getOwnedPropertyIds: () => getOwned() }));
const upload = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: { from: () => ({ upload: (...a: unknown[]) => upload(...a), getPublicUrl: () => ({ data: { publicUrl: "https://pub/checkin/x.jpg" } }) }) },
  }),
}));
import { POST } from "../route";

function form(fields: Record<string, unknown>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) { if (v instanceof File) fd.append(k, v); else fd.append(k, String(v)); }
  // Stub formData() directly — the vitest+Node environment can't reliably
  // round-trip a FormData body through Request serialisation (webidl assert).
  // Pattern mirrors src/app/api/stay/[bookingId]/save-docs/__tests__/route.test.ts.
  return { formData: () => Promise.resolve(fd) } as never;
}
const img = (type: string) => new File([new Uint8Array([1, 2, 3])], "p", { type });
const PID = "11111111-1111-4111-8111-111111111111";

beforeEach(() => { vi.clearAllMocks(); upload.mockResolvedValue({ error: null }); });

it("403 when caller does not own the property", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["other"]);
  const res = await POST(form({ propertyId: PID, file: img("image/jpeg") }));
  expect(res.status).toBe(403);
});
it("415 on an SVG (guest-facing XSS) / non-image", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue([PID]);
  const res = await POST(form({ propertyId: PID, file: img("image/svg+xml") }));
  expect(res.status).toBe(415);
});
it("200 + url on a valid owned image", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue([PID]);
  const res = await POST(form({ propertyId: PID, file: img("image/jpeg") }));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ url: "https://pub/checkin/x.jpg" });
  expect(upload).toHaveBeenCalled();
});
