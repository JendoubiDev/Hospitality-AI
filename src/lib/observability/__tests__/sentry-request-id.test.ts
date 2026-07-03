import { describe, it, expect } from "vitest";
import type { ErrorEvent } from "@sentry/nextjs";
import { tagRequestId } from "../sentry-request-id";

const evt = (headers?: Record<string, string | string[]>, tags?: Record<string, string>) =>
  ({ request: headers ? { headers } : undefined, tags }) as unknown as ErrorEvent;

describe("tagRequestId (E-7)", () => {
  it("promotes x-request-id to a request_id tag", () => {
    const out = tagRequestId(evt({ "x-request-id": "req-123" }));
    expect(out.tags?.request_id).toBe("req-123");
  });

  it("handles capitalized header casing", () => {
    expect(tagRequestId(evt({ "X-Request-Id": "req-abc" })).tags?.request_id).toBe("req-abc");
  });

  it("uses the first value when the header is an array", () => {
    expect(tagRequestId(evt({ "x-request-id": ["req-1", "req-2"] })).tags?.request_id).toBe("req-1");
  });

  it("preserves existing tags", () => {
    const out = tagRequestId(evt({ "x-request-id": "r" }, { existing: "keep" }));
    expect(out.tags).toMatchObject({ existing: "keep", request_id: "r" });
  });

  it("no-ops (no throw) when there is no request or header", () => {
    expect(tagRequestId(evt(undefined)).tags?.request_id).toBeUndefined();
    expect(tagRequestId(evt({})).tags?.request_id).toBeUndefined();
  });
});
