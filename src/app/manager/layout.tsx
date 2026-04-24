import BottomTabBar from "@/components/manager/BottomTabBar";
import Sidebar from "@/components/manager/Sidebar";
import { ManagerHeader } from "./manager-header";
import { Toaster } from "@/components/ui/sonner";
import WelcomeTour from "@/components/manager/WelcomeTour";
import { DemoBanner } from "@/components/manager/DemoBanner";
import { I18nProvider } from "@/lib/i18n/context";
import { PlanProvider } from "@/lib/plans/context";


import { UndoWrapper } from "./undo-wrapper";
import { PageTransition } from "@/components/manager/PageTransition";

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
    <PlanProvider>
    <UndoWrapper>
      <div className="min-h-screen bg-muted/30">
        <Sidebar />
        <div className="lg:pl-64">
          <ManagerHeader />
          <main className="mx-auto max-w-lg lg:max-w-6xl lg:px-8 lg:py-8 pb-20 lg:pb-8 flex flex-col min-h-[calc(100vh-4rem)]">
            <div className="px-4 lg:px-0 pt-2 lg:pt-0 empty:hidden">
              <DemoBanner />
            </div>
            <PageTransition>{children}</PageTransition>
          </main>
        </div>
        <BottomTabBar />
        <Toaster />
        <WelcomeTour />
      </div>
    </UndoWrapper>
    </PlanProvider>
    </I18nProvider>
  );
}
