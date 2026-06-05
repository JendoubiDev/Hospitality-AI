import { I18nProvider } from "@/lib/i18n/context";

// Wraps /account-deleted with I18nProvider so useI18n() resolves the
// browser locale. Without this, t() falls back to the default context
// (returns the key as-is) — same pattern as /setup/layout.tsx.
export default function AccountDeletedLayout({ children }: { children: React.ReactNode }) {
  return <I18nProvider>{children}</I18nProvider>;
}
