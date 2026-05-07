import { I18nProvider } from "@/lib/i18n/context";

// Wraps every /h/<handle> route with I18nProvider so useI18n() resolves
// the visitor's locale (browser auto-detect via context.tsx). Same pattern
// used for /setup — without it, t() falls back to the default context and
// returns translation keys verbatim.
export default function HostHubLayout({ children }: { children: React.ReactNode }) {
  return <I18nProvider>{children}</I18nProvider>;
}
