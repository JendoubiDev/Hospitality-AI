import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse, NextRequest } from "next/server";

const captureException = vi.fn();
vi.mock("@sentry/nextjs", () => ({ captureException: (...a: unknown[]) => captureException(...a) }));
vi.mock("@/lib/request-id", () => ({ getRequestId: () => Promise.resolve("req-123") }));

const { withApiHandler } = await import("../api-handler");
const { ApiError } = await import("../api-error");

const req = () => new NextRequest("http://localhost/api/thing");

beforeEach(() => captureException.mockClear());

describe("withApiHandler (E-10)", () => {
  it("passes a normal Response through untouched", async () => {
    const wrapped = withApiHandler(async () => NextResponse.json({ ok: true }));
    const res = await wrapped(req(), undefined);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(captureException).not.toHaveBeenCalled();
  });

  it("turns a thrown ApiError into its controlled status + flat shape", async () => {
    const wrapped = withApiHandler(async () => { throw new ApiError("bad_input", "Nope", 422); });
    const res = await wrapped(req(), undefined);
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "Nope", code: "bad_input" });
    expect(captureException).not.toHaveBeenCalled(); // controlled → not an incident
  });

  it("turns an unexpected throw into a safe 500 + logs to Sentry", async () => {
    const wrapped = withApiHandler(async () => { throw new Error("db exploded"); }, "api/thing");
    const res = await wrapped(req(), undefined);
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBeTruthy();
    expect(captureException).toHaveBeenCalledTimes(1);
    expect(captureException.mock.calls[0]?.[1]).toMatchObject({ extra: { context: "api/thing", requestId: "req-123" } });
  });

  it("forwards req + ctx (dynamic route params) to the handler", async () => {
    const seen: unknown[] = [];
    const wrapped = withApiHandler(async (r, ctx) => { seen.push(ctx); return NextResponse.json({ ok: true }); });
    await wrapped(req(), { params: Promise.resolve({ id: "x" }) });
    expect(seen).toHaveLength(1);
  });
});
