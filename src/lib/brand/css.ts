/**
 * Brand color → CSS variable helpers.
 *
 * The DS uses HSL components in space-separated form (`H S% L%`) so that
 * `hsl(var(--primary))` and `hsl(var(--primary) / 0.5)` both work. Hosts
 * configure their brand color as a hex literal in /manager/settings/property
 * — these helpers convert hex to that form for inline override on
 * guest-facing pages.
 */

const VALID_HEX = /^#?[0-9a-fA-F]{6}$/;

interface HSL {
  h: number;
  s: number;
  l: number;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = hex.replace(/^#/, "");
  if (cleaned.length !== 6) return null;
  const num = parseInt(cleaned, 16);
  if (Number.isNaN(num)) return null;
  return {
    r: (num >> 16) & 0xff,
    g: (num >> 8) & 0xff,
    b: num & 0xff,
  };
}

function rgbToHsl({ r, g, b }: { r: number; g: number; b: number }): HSL {
  const rNorm = r / 255;
  const gNorm = g / 255;
  const bNorm = b / 255;
  const max = Math.max(rNorm, gNorm, bNorm);
  const min = Math.min(rNorm, gNorm, bNorm);
  const delta = max - min;

  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    switch (max) {
      case rNorm:
        h = ((gNorm - bNorm) / delta + (gNorm < bNorm ? 6 : 0)) * 60;
        break;
      case gNorm:
        h = ((bNorm - rNorm) / delta + 2) * 60;
        break;
      case bNorm:
        h = ((rNorm - gNorm) / delta + 4) * 60;
        break;
    }
  }

  return { h, s: s * 100, l: l * 100 };
}

/**
 * Convert a hex color (`#aabbcc` or `aabbcc`) to the DS HSL var format
 * (`"H S% L%"`). Returns null for invalid input — the caller renders the
 * default theme color instead of crashing.
 */
export function hexToHslVar(hex: string | null | undefined): string | null {
  if (!hex || !VALID_HEX.test(hex)) return null;
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const { h, s, l } = rgbToHsl(rgb);
  return `${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%`;
}

/**
 * Pick a readable foreground (white vs black) for a brand color. Uses the
 * WCAG-recommended relative-luminance formula — anything below ~0.5 is
 * dark enough for white text, above gets black text. Returns the result
 * in the DS HSL var format so callers can drop it straight into a
 * `--primary-foreground:` override.
 */
export function readableForeground(hex: string | null | undefined): string | null {
  if (!hex || !VALID_HEX.test(hex)) return null;
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const toLinear = (c: number) => {
    const norm = c / 255;
    return norm <= 0.03928 ? norm / 12.92 : Math.pow((norm + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
  return lum > 0.5 ? "0 0% 0%" : "0 0% 100%";
}
