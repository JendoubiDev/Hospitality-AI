/**
 * Sanitises user input before it is interpolated into a PostgREST filter value
 * (`.ilike()`, `.filter(col, "ilike", …)`, `.or(…)`).
 *
 * Two distinct threats are handled:
 *   1. ILIKE wildcards (`%`, `_`) — escaped (not stripped) so a user query like
 *      "100%" matches the literal text instead of becoming an expensive
 *      open-ended pattern.
 *   2. PostgREST `.or()` delimiters (`,` `(` `)`) — stripped, because they are
 *      used to split/group conditions; leaving them in lets a value break out
 *      of its position and inject extra predicates. (RLS still scopes results,
 *      but the query can be nudged into running filters the caller didn't ask
 *      for.)
 *
 * Shared by /api/search and the AI assistant tools so both stay consistent.
 */
export function escapePostgrestPattern(input: string): string {
  return input
    .replace(/[%_\\]/g, "\\$&") // escape ILIKE wildcards
    .replace(/[(),]/g, ""); // strip PostgREST or-syntax delimiters
}
