import { describe, it, expect } from "vitest";
import { sniffImageType } from "../magic-bytes";

const u8 = (...b: number[]) => new Uint8Array(b);

describe("sniffImageType (B-7)", () => {
  it("detects JPEG", () => expect(sniffImageType(u8(0xff, 0xd8, 0xff, 0xe0, 0x00))).toBe("image/jpeg"));
  it("detects PNG", () => expect(sniffImageType(u8(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00))).toBe("image/png"));
  it("detects GIF", () => expect(sniffImageType(u8(0x47, 0x49, 0x46, 0x38, 0x39, 0x61))).toBe("image/gif"));
  it("detects WEBP (RIFF....WEBP)", () =>
    expect(sniffImageType(u8(0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50))).toBe("image/webp"));

  it("rejects an HTML/script payload mislabeled as an image", () => {
    // "<script>a" — what a stored-XSS payload would start with
    const html = new Uint8Array([0x3c, 0x73, 0x63, 0x72, 0x69, 0x70, 0x74, 0x3e, 0x61]);
    expect(sniffImageType(html)).toBeNull();
  });

  it("rejects an SVG (text) payload", () => {
    const svg = new TextEncoder().encode("<svg xmlns=");
    expect(sniffImageType(svg)).toBeNull();
  });

  it("returns null for too-short input", () => expect(sniffImageType(u8(0xff, 0xd8))).toBeNull());
});
