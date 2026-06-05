import { describe, it, expect, vi, beforeEach } from "vitest";
const requireAuth = vi.fn();
vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: () => requireAuth() }));
const getOwned = vi.fn();
vi.mock("@/lib/supabase/get-property-id", () => ({ getOwnedPropertyIds: () => getOwned() }));
const loadBooking = vi.fn();
vi.mock("@/lib/compliance/booking-data", () => ({ loadComplianceBooking: () => loadBooking() }));
const genTxt = vi.fn();
vi.mock("@/lib/compliance/alloggiati", () => ({ generateAlloggiatiTxt: () => genTxt() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { rooms: { property_id: "p1" } } }) }) }) }),
}) }));
import { GET } from "../route";

const req = () => new Request("http://x") as never;
const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;
beforeEach(() => { vi.clearAllMocks(); });

it("403 when caller does not own the property", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["other"]);
  const res = await GET(req(), ctx("bk1"));
  expect(res.status).toBe(403);
});
it("422 when there are no complete guest records", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["p1"]);
  loadBooking.mockResolvedValue({ bookingRef: "CS-1", guests: [] });
  genTxt.mockReturnValue({ content: Buffer.from(""), errors: [{ guestName: "x", missingFields: ["docNumber"] }] });
  const res = await GET(req(), ctx("bk1"));
  expect(res.status).toBe(422);
});
it("200 returns the tracciato as a text/plain attachment", async () => {
  requireAuth.mockResolvedValue({ user: { id: "u1" }, error: null });
  getOwned.mockResolvedValue(["p1"]);
  loadBooking.mockResolvedValue({ bookingRef: "CS-1", guests: [{}] });
  genTxt.mockReturnValue({ content: Buffer.from("RECORD1\r\n"), errors: [] });
  const res = await GET(req(), ctx("bk1"));
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("text/plain");
  expect(res.headers.get("content-disposition")).toContain("ross1000-CS-1.txt");
  expect(await res.text()).toContain("RECORD1");
});
