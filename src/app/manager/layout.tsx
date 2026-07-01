import { cookies } from "next/headers";
import BottomTabBar from "@/components/manager/BottomTabBar";
import Sidebar from "@/components/manager/Sidebar";
import { ManagerHeader } from "./manager-header";
import { Toaster } from "@/components/ui/sonner";
import WelcomeTour from "@/components/manager/WelcomeTourLazy";
import { DemoBanner } from "@/components/manager/DemoBanner";
import { I18nProvider } from "@/lib/i18n/context";
import { PlanProvider } from "@/lib/plans/context";
import { UndoWrapper } from "./undo-wrapper";
import { PageTransition } from "@/components/manager/PageTransition";
import { PushResync } from "@/components/manager/PushResync";
import { createServerClient } from "@supabase/ssr";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { PropertyScopeProvider, type Scope } from "@/lib/scope/context";
import { ScopeBanner } from "@/components/manager/ScopeBanner";

const ACTIVE_PROPERTY_COOKIE = "bedly-active-property";

export default async function ManagerLayout({ children }: { children: React.ReactNode }) {
  // Resolve scope + properties server-side so the client hydrates with
  // the correct state on first paint (no flash, no spinner).
  let initialScope: Scope = "all";
  let initialProperties: Array<{ id: string; name: string; propertyType?: string | null; currency?: string | null; unitKinds?: { room: number; unit: number } }> = [];
  try {
    const cookieStore = await cookies();
    const cookieValue = cookieStore.get(ACTIVE_PROPERTY_COOKIE)?.value;

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
        },
      }
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const ownedIds = await getOwnedPropertyIds(user.id);
      if (ownedIds.length > 0) {
        const admin = createAdminClient();
        const { data: props } = await admin
          .from("properties")
          .select("id, name, property_type, currency")
          .in("id", ownedIds)
          .order("created_at", { ascending: true });

        // Per-property unit_kind composition feeds the dynamic lexicon
        // (Camere / Appartamenti / Alloggi) — spec 2026-06-05.
        const { data: roomRows } = await admin
          .from("rooms")
          .select("property_id, unit_kind")
          .in("property_id", ownedIds);
        const kindCounts = new Map<string, { room: number; unit: number }>();
        for (const r of roomRows ?? []) {
          const c = kindCounts.get(r.property_id as string) ?? { room: 0, unit: 0 };
          if (r.unit_kind === "unit") c.unit += 1;
          else c.room += 1;
          kindCounts.set(r.property_id as string, c);
        }

        initialProperties = (props ?? []).map((p) => ({
          id: p.id as string,
          name: (p.name as string) ?? "Property",
          propertyType: (p.property_type as string) ?? null,
          currency: (p.currency as string) ?? null,
          unitKinds: kindCounts.get(p.id as string) ?? { room: 0, unit: 0 },
        }));
        if (cookieValue && ownedIds.includes(cookieValue)) {
          initialScope = cookieValue;
        }
      }
    }
  } catch (err) {
    console.error("[manager/layout] scope fetch failed", err);
  }

  return (
    <I18nProvider>
    <PlanProvider>
    <UndoWrapper>
    <PropertyScopeProvider initialScope={initialScope} initialProperties={initialProperties}>
      <div
        className="min-h-screen bg-muted/30"
        style={
          {
            // Named offsets for full-bleed `fixed` manager surfaces (e.g. the
            // Inbox split view) so they clear the sticky header (top) and the
            // mobile bottom-tab-bar (bottom) without re-hardcoding pixel
            // literals at each call site. Single source of truth — change here.
            "--manager-header-h": "73px",
            "--manager-bottombar-h": "73px",
          } as React.CSSProperties
        }
      >
        <Sidebar />
        <div className="lg:pl-64">
          <ManagerHeader />
          <main className="mx-auto max-w-lg lg:max-w-6xl lg:px-8 lg:py-8 pb-20 lg:pb-8 flex flex-col min-h-[calc(100vh-4rem)]">
            <div className="px-4 lg:px-0 pt-2 lg:pt-0 empty:hidden">
              <DemoBanner />
            </div>
            <ScopeBanner />
            <PageTransition>{children}</PageTransition>
          </main>
        </div>
        <BottomTabBar />
        <Toaster />
        <WelcomeTour />
        <PushResync />
      </div>
    </PropertyScopeProvider>
    </UndoWrapper>
    </PlanProvider>
    </I18nProvider>
  );
}
