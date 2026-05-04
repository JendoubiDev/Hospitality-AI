/**
 * Backwards-compat alias for {@link PageHeader}. Settings pages were the
 * first to ship this pattern; once we generalised it to every manager
 * page we kept the old name working so the previous imports still compile.
 * New code should import `PageHeader` directly.
 */
export { PageHeader as SettingsHeader } from "./PageHeader";
