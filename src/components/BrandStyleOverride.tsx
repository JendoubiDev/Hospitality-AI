import { hexToHslVar, readableForeground } from "@/lib/brand/css";

/**
 * Inline `<style>` block that overrides the DS primary tokens
 * (`--primary`, `--primary-foreground`, `--ring`) with the host's
 * configured brand color. Drop into the root of any guest-facing page
 * (booking widget, digital guide, host hub) to make the host's color
 * theme propagate to every Button/Badge/Link rendered inside.
 *
 * Renders nothing when `color` is null/invalid — the page falls back to
 * the platform's default Bedly red.
 *
 * Server-component-safe (just returns markup, no client state).
 */
export function BrandStyleOverride({ color }: { color: string | null | undefined }) {
  const hsl = hexToHslVar(color);
  const fg = readableForeground(color);
  if (!hsl) return null;

  // Scoped to a CSS class instead of `:root` so the manager dashboard
  // (rendered alongside guest pages in dev/preview shells) keeps its own
  // theme. Each guest layout wraps content with `data-bedly-brand="1"`.
  const css = `
[data-bedly-brand="1"] {
  --primary: ${hsl};
  --ring: ${hsl};${fg ? `\n  --primary-foreground: ${fg};` : ""}
}
`;

  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}
