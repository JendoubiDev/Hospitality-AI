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
  let initialProperties: Array<{ id: string; name: string }> = [];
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
          .select("id, name")
          .in("id", ownedIds)
          .order("created_at", { ascending: true });
        initialProperties = (props ?? []).map((p) => ({
          id: p.id as string,
          name: (p.name as string) ?? "Property",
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
      <div className="min-h-screen bg-muted/30">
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
      </div>
    </PropertyScopeProvider>
    </UndoWrapper>
    </PlanProvider>
    </I18nProvider>
  );
}
