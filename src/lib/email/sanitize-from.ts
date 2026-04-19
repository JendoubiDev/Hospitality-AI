export function safeFromName(name: string): string {
  return name
    .replace(/[\r\n]/g, " ")
    .replace(/["\\<>]/g, "")
    .trim()
    .slice(0, 64) || "Bedly";
}
