import { describe, expect, it } from "vitest";

import { isInternalEmail, parseInternalEmails } from "../internal-access";

describe("internal security route access", () => {
  it("parses comma-separated allowlist emails", () => {
    expect(parseInternalEmails(" Giuseppe@Bedly.io, ali@example.com ,, ")).toEqual([
      "giuseppe@bedly.io",
      "ali@example.com",
    ]);
  });

  it("matches allowlisted emails case-insensitively", () => {
    expect(isInternalEmail("GIUSEPPE@BEDLY.IO", ["giuseppe@bedly.io"])).toBe(true);
  });

  it("rejects missing or non-allowlisted emails", () => {
    expect(isInternalEmail(null, ["giuseppe@bedly.io"])).toBe(false);
    expect(isInternalEmail("host@example.com", ["giuseppe@bedly.io"])).toBe(false);
  });
});
