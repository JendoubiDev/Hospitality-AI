import { describe, expect, it } from "vitest";

import { isInternalEmail, normalizeEmail, parseInternalEmails } from "../internal-access";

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

  it("normalizes gmail plus-tags so devs reuse one allowlist entry across test addresses", () => {
    expect(normalizeEmail("giuseppe.galati84+test@gmail.com")).toBe("giuseppegalati84@gmail.com");
    expect(normalizeEmail("Giuseppe.Galati84+nadia@Gmail.com")).toBe("giuseppegalati84@gmail.com");
    expect(isInternalEmail("giuseppe.galati84+anything@gmail.com", ["giuseppegalati84@gmail.com"])).toBe(true);
  });

  it("strips gmail dots and treats googlemail.com identically", () => {
    expect(normalizeEmail("j.s.mith@googlemail.com")).toBe("jsmith@googlemail.com");
  });

  it("leaves non-gmail addresses untouched apart from plus-tag stripping", () => {
    expect(normalizeEmail("user.name+tag@bedly.io")).toBe("user.name@bedly.io");
  });

  it("recovers from env-var encoding noise (literal \\n suffix and quote chars)", () => {
    // Vercel UI occasionally encodes trailing newlines as the literal
    // characters `\` and `n` rather than a real newline. Strip them so the
    // allowlist still matches.
    expect(normalizeEmail('giuseppe.galati84@gmail.com\\n')).toBe("giuseppegalati84@gmail.com");
    expect(normalizeEmail('"giuseppe@bedly.io"')).toBe("giuseppe@bedly.io");
    expect(parseInternalEmails('giuseppe.galati84@gmail.com\\n')).toEqual([
      "giuseppegalati84@gmail.com",
    ]);
  });
});
