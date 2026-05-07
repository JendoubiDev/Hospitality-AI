// Handles that may not be claimed because they collide with our route tree
// or are intuitively reserved (admin / www / etc.). The list is the source
// of truth used by the auto-generator, the public availability endpoint,
// and the backend insert/update validation.
//
// Add to this list when introducing a new top-level route. Keep the values
// strictly lowercase to match the regex enforced at the DB level.

export const RESERVED_HANDLES: ReadonlySet<string> = new Set([
  // Bedly product surfaces
  "admin",
  "api",
  "book",
  "booking",
  "chat",
  "coming-soon",
  "dashboard",
  "demo",
  "demo-property",
  "features",
  "forgot-password",
  "get-listed",
  "guide",
  "h",
  "help",
  "host",
  "login",
  "logout",
  "manager",
  "mockup",
  "onboarding",
  "partners",
  "pricing",
  "privacy",
  "reset-password",
  "review",
  "services",
  "setup",
  "signup",
  "support",
  "terms",
  "verify",
  "verify-email",
  "www",
  // 4 supported locale codes
  "en",
  "it",
  "de",
  "fr",
]);

export function isReserved(handle: string): boolean {
  return RESERVED_HANDLES.has(handle.toLowerCase());
}
