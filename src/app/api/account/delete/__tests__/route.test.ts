import { it, expect, vi, beforeEach } from "vitest";

const requireAuth = vi.fn();
vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: () => requireAuth() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/stripe", () => ({ getStripe: () => null }));
const deleteAccount = vi.fn();
vi.mock("@/lib/account/delete-account", () => ({ deleteAccount: (...a: unknown[]) => deleteAccount(...a) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => Promise.resolve({ success: true }) }));

import { POST } from "../route";
const req = (body: unknown) => new Request("http://x", { method: "POST", body: JSON.stringify(body) }) as never;
beforeEach(() => vi.clearAllMocks());

it("401 when not authenticated", async () => {
  requireAuth.mockResolvedValue({ error: new Response("no", { status: 401 }) });
  const res = await POST(req({ email: "h@x.com" }));
  expect(res.status).toBe(401);
});

it("400 when the typed email does not match the account", async () => {
  requireAuth.mockResolvedValue({ error: null, user: { id: "u1", email: "h@x.com" } });
  const res = await POST(req({ email: "wrong@x.com" }));
  expect(res.status).toBe(400);
  expect(deleteAccount).not.toHaveBeenCalled();
});

it("deletes the account when the typed email matches (case-insensitive)", async () => {
  requireAuth.mockResolvedValue({ error: null, user: { id: "u1", email: "h@x.com" } });
  deleteAccount.mockResolvedValue({ branch: "A", propertyCount: 0 });
  const res = await POST(req({ email: "H@X.com" }));
  expect(res.status).toBe(200);
  expect(deleteAccount).toHaveBeenCalledWith(expect.anything(), null, { userId: "u1", email: "h@x.com" });
  expect(await res.json()).toMatchObject({ ok: true });
});
