import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

// Mock the auth + rate-limit layers — the validation guards we want to test
// fire before any DB / storage call, so admin client can stay minimal.
vi.mock("@/lib/guide-token", () => ({
  validateGuideToken: () => true,
}));

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: () => Promise.resolve({ success: true }),
}));

const uploadCalls: Array<{ path: string; mimeType: string; bytes: number }> = [];
let lastUpdate: Record<string, unknown> | null = null;

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: {
      from: () => ({
        upload: (path: string, bytes: Uint8Array, opts: { contentType: string }) => {
          uploadCalls.push({ path, mimeType: opts.contentType, bytes: bytes.byteLength });
          return Promise.resolve({ error: null });
        },
      }),
    },
    from: () => {
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        order: () => builder,
        limit: () => builder,
        maybeSingle: () => Promise.resolve({ data: { id: "bg-1", extracted_fields: {} } }),
        update: (patch: Record<string, unknown>) => {
          lastUpdate = patch;
          const u: Record<string, unknown> = { eq: () => u };
          return u;
        },
      };
      return builder;
    },
  }),
}));

const { POST } = await import("../route");

function buildRequest(formData: FormData, query = "token=anytoken"): NextRequest {
  // The vitest+node environment's built-in Request.formData() can't reliably
  // round-trip a FormData body. Build a minimal stub that exposes only what
  // the route uses: `nextUrl.searchParams` + `formData()` + `headers`.
  const url = `http://localhost/api/stay/booking-1/save-docs?${query}`;
  return {
    nextUrl: new URL(url),
    headers: new Headers(),
    formData: () => Promise.resolve(formData),
  } as unknown as NextRequest;
}

function imageFile(mime: string, sizeBytes: number, name = "doc.bin"): File {
  return new File([new Uint8Array(sizeBytes)], name, { type: mime });
}

function videoFile(mime: string, sizeBytes: number, name = "selfie.bin"): File {
  return new File([new Uint8Array(sizeBytes)], name, { type: mime });
}

const params = Promise.resolve({ bookingId: "booking-1" });

beforeEach(() => {
  uploadCalls.length = 0;
  lastUpdate = null;
});

describe("POST /api/stay/[bookingId]/save-docs", () => {
  it("rejects with 400 when `front` is missing", async () => {
    const form = new FormData();
    const res = await POST(buildRequest(form), { params });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/front is required/i);
  });

  it("rejects with 413 when front image > 5 MB", async () => {
    const form = new FormData();
    form.append("front", imageFile("image/jpeg", 6 * 1024 * 1024));
    const res = await POST(buildRequest(form), { params });
    expect(res.status).toBe(413);
  });

  it("rejects with 415 when front has unsupported MIME (e.g. application/pdf)", async () => {
    const form = new FormData();
    form.append("front", imageFile("application/pdf", 100));
    const res = await POST(buildRequest(form), { params });
    expect(res.status).toBe(415);
  });

  it("rejects with 415 when selfie_video MIME is not in the bucket allowlist", async () => {
    const form = new FormData();
    form.append("front", imageFile("image/jpeg", 100));
    form.append("selfie_video", videoFile("video/quicktime", 100));
    const res = await POST(buildRequest(form), { params });
    expect(res.status).toBe(415);
    expect((await res.json()).error).toMatch(/selfie_video/);
  });

  it("rejects with 413 when selfie_video > 30 MB", async () => {
    const form = new FormData();
    form.append("front", imageFile("image/jpeg", 100));
    form.append("selfie_video", videoFile("video/webm", 31 * 1024 * 1024));
    const res = await POST(buildRequest(form), { params });
    expect(res.status).toBe(413);
  });

  it("strips MIME codec params before passing to storage Content-Type", async () => {
    const form = new FormData();
    form.append("front", imageFile("image/jpeg", 100));
    form.append("selfie_video", videoFile("video/webm;codecs=vp9", 1024));
    const res = await POST(buildRequest(form), { params });
    expect(res.status).toBe(200);
    const videoUpload = uploadCalls.find((u) => u.path.includes("selfie-"));
    expect(videoUpload).toBeDefined();
    // The codec parameter must not leak to the bucket policy check.
    expect(videoUpload?.mimeType).toBe("video/webm");
  });

  it("accepts heic doc front (bucket allowlist + extension map)", async () => {
    const form = new FormData();
    form.append("front", imageFile("image/heic", 100, "doc.heic"));
    const res = await POST(buildRequest(form), { params });
    expect(res.status).toBe(200);
    const frontUpload = uploadCalls.find((u) => u.path.includes("doc-front-"));
    expect(frontUpload?.path).toMatch(/\.heic$/);
    expect(frontUpload?.mimeType).toBe("image/heic");
  });

  it("uses guestId query param when provided (instead of most-recent row)", async () => {
    // We can't easily assert WHICH .eq() got called without a richer mock —
    // but we can at least confirm the route reaches the 200 path with the
    // param + that the booking_guests UPDATE still includes doc_storage_paths.
    const form = new FormData();
    form.append("front", imageFile("image/jpeg", 100));
    const res = await POST(buildRequest(form, "token=t&guestId=guest-42"), { params });
    expect(res.status).toBe(200);
    expect(lastUpdate).toBeTruthy();
    const fields = (lastUpdate?.extracted_fields ?? {}) as Record<string, unknown>;
    expect(fields).toHaveProperty("doc_storage_paths");
  });
});
