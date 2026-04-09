import BottomTabBar from "@/components/manager/BottomTabBar";
import Sidebar from "@/components/manager/Sidebar";
import { ManagerHeader } from "./manager-header";
import { Toaster } from "@/components/ui/sonner";
import { I18nProvider } from "@/lib/i18n/context";

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <div className="min-h-screen bg-muted/30">
        <Sidebar />
        <div className="lg:pl-64">
          <ManagerHeader />
          <main className="mx-auto max-w-lg lg:max-w-full lg:px-8 lg:py-8 pb-20 lg:pb-8">{children}</main>
        </div>
        <BottomTabBar />
        <Toaster />
      </div>
    </I18nProvider>
  );
}
