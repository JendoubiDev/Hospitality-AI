import { I18nProvider } from "@/lib/i18n/context";

// Wraps every /setup, /setup/intro and /setup/success route with the
// shared I18nProvider so useI18n() resolves the host's locale. Without
// this, t() falls back to the default context (returns the key as-is)
// and users see raw "setup.step1.title" text instead of translated
// strings — confirmed bug, fixed alongside #168 / #175.
export default function SetupLayout({ children }: { children: React.ReactNode }) {
  return <I18nProvider>{children}</I18nProvider>;
}
