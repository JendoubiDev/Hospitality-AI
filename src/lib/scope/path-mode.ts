/**
 * Classify a manager pathname into a scope mode.
 *
 * - "aggregate"     → pages that show data across all owned properties.
 *                     The sidebar switcher acts as a filter; "Tutte le
 *                     proprietà" is an available option.
 * - "per-property"  → pages tied to one specific property (Settings, individual
 *                     Room/Booking detail, Extras). The switcher omits "Tutte"
 *                     and becomes a context selector.
 * - "hidden"        → pages where the switcher should not render at all
 *                     (login, account-level security/AI).
 */
export type PathMode = "aggregate" | "per-property" | "hidden";

const HIDDEN_PATHS = new Set<string>([
  "/manager/login",
  "/manager/security",
  "/manager/ai",
]);

const AGGREGATE_EXACT = new Set<string>([
  "/manager/home",
  "/manager/rooms",
  "/manager/bookings",
  "/manager/calendar",
  "/manager/inbox",
  "/manager/tasks",
  "/manager/stats",
  "/manager/guests",
]);

// Match exactly or as a parent path. /manager/rooms matches /manager/rooms/anything,
// but /manager/rooms (exact) is caught by AGGREGATE_EXACT first above.
const PER_PROPERTY_PREFIXES = [
  "/manager/settings",
  "/manager/rooms",
  "/manager/bookings",
  "/manager/extras",
];

export function pathMode(pathname: string): PathMode {
  if (HIDDEN_PATHS.has(pathname)) return "hidden";
  // Exact aggregate paths win before prefix checks so /manager/rooms stays aggregate
  if (AGGREGATE_EXACT.has(pathname)) return "aggregate";
  if (PER_PROPERTY_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return "per-property";
  }
  return "aggregate"; // safe default
}
