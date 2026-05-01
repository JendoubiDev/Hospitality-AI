/**
 * Format a Date as YYYY-MM-DD using its **local** components, not UTC.
 *
 * The bug being avoided (issue #112): `d.toISOString().split("T")[0]` converts
 * the Date to UTC first. For any user east of UTC (Europe/Rome is UTC+1, +2 in
 * DST), midnight local becomes 22:00 UTC the day before, so the returned
 * string is yesterday's date. Symptom: guest picks Wed 6 May in the booking
 * widget, the DB ends up with check_in='2026-05-05' silently. The Total /
 * nights / extras stay correct, the manager dashboard renders the wrong day
 * with no warning, the guest no-shows from the host's POV on the day they
 * actually arrive.
 *
 * Use this anywhere a Date represents a calendar day in the **viewer's**
 * timezone (booking widget, manager calendar cells, today-highlight, etc.).
 *
 * Do NOT use this for server-side "today" computations across timezones —
 * those need todayInZone() in src/lib/assistant/system-prompt.ts which takes
 * the property's configured timezone.
 */
export function localISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
