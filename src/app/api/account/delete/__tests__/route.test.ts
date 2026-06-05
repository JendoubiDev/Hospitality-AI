import { describe, it, expect, vi, beforeEach } from "vitest";

const requireAuth = vi.fn();
vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: () => requireAuth() }));

const verifyOtp = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => Promise.resolve({ auth: { verifyOtp } }) }));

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
  const res = await POST(req({ code: "123456" }));
  expect(res.status).toBe(401);
});

it("401 on invalid OTP", async () => {
  requireAuth.mockResolvedValue({ error: null, user: { id: "u1", email: "h@x.com" } });
  verifyOtp.mockResolvedValue({ data: { user: null }, error: { message: "bad" } });
  const res = await POST(req({ code: "000000" }));
  expect(res.status).toBe(401);
  expect(deleteAccount).not.toHaveBeenCalled();
});

it("deletes the account on valid OTP", async () => {
  requireAuth.mockResolvedValue({ error: null, user: { id: "u1", email: "h@x.com" } });
  verifyOtp.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
  deleteAccount.mockResolvedValue({ branch: "A", propertyCount: 0 });
  const res = await POST(req({ code: "123456" }));
  expect(res.status).toBe(200);
  expect(deleteAccount).toHaveBeenCalledWith(expect.anything(), null, { userId: "u1", email: "h@x.com" });
  const json = await res.json();
  expect(json).toMatchObject({ ok: true, branch: "A" });
});
