export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = checkIn.slice(0, 10);
  const b = checkOut.slice(0, 10);
  const ms = Date.UTC(
    Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1, Number(b.slice(8, 10))
  ) - Date.UTC(
    Number(a.slice(0, 4)), Number(a.slice(5, 7)) - 1, Number(a.slice(8, 10))
  );
  return Math.max(1, Math.round(ms / 86400000));
}
