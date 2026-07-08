import { it, expect, vi, beforeEach } from "vitest";
const requireAuth = vi.fn();
vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: () => requireAuth() }));
const getOwned = vi.fn();
vi.mock("@/lib/supabase/get-property-id", () => ({ getOwnedPropertyIds: () => getOwned() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 19 }) }));
const upload = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: {
      from: () => ({
        upload: (...a: unknown[]) => upload(...a),
        createSignedUrl: () =>
          Promise.resolve({ data: { signedUrl: "https://priv/checkin-photos/x.jpg?token=abc" }, error: null }),
      }),
    },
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

// Real magic bytes so the B·N-1 sniff check passes for legitimate uploads.
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const validImg = (type: string) => new File([JPEG_BYTES], "p", { type });
const spoofedImg = (type: string) => new File([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])], "p", { type });
const PID = "11111111-1111-4111-8111-111111111111";

beforeEach(() => { vi.clearAllMocks(); upload.mockResolvedValue({ error: null }); });

it("403 when caller does not own the property", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["other"]);
  const res = await POST(form({ propertyId: PID, file: validImg("image/jpeg") }));
  expect(res.status).toBe(403);
});
it("415 on an SVG (guest-facing XSS) / non-image", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue([PID]);
  const res = await POST(form({ propertyId: PID, file: validImg("image/svg+xml") }));
  expect(res.status).toBe(415);
});
it("B·N-1: 415 when the file's actual bytes don't match its declared Content-Type", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue([PID]);
  const res = await POST(form({ propertyId: PID, file: spoofedImg("image/jpeg") }));
  expect(res.status).toBe(415);
  expect(upload).not.toHaveBeenCalled();
});
it("200 + signed url on a valid owned image (B-8: private bucket, not a public URL)", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue([PID]);
  const res = await POST(form({ propertyId: PID, file: validImg("image/jpeg") }));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ url: "https://priv/checkin-photos/x.jpg?token=abc" });
  expect(upload).toHaveBeenCalled();
  expect(upload.mock.calls[0][0]).toMatch(/^checkin\//);
});
