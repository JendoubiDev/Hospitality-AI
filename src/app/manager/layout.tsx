import BottomTabBar from "@/components/manager/BottomTabBar";
import Sidebar from "@/components/manager/Sidebar";
import { SignOutButton } from "./sign-out-button";
import { Separator } from "@/components/ui/separator";
import { Toaster } from "@/components/ui/sonner";

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-muted/30">
      <Sidebar />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border">
          <div className="mx-auto flex max-w-lg lg:max-w-full items-center justify-between px-4 lg:px-8 py-4">
            {/* Mobile: property name */}
            <div className="lg:hidden">
              <h1 className="text-lg font-bold text-foreground">Casa Galati</h1>
              <p className="text-sm text-muted-foreground">Boutique Rooms</p>
            </div>
            {/* Desktop: greeting */}
            <div className="hidden lg:block">
              <h1 className="text-xl font-bold text-foreground">
                Welcome back
              </h1>
              <p className="text-sm text-muted-foreground">
                Here&apos;s what&apos;s happening today
              </p>
            </div>
            <SignOutButton />
          </div>
        </header>
        <main className="mx-auto max-w-lg lg:max-w-full lg:px-8 lg:py-8 pb-20 lg:pb-8">{children}</main>
      </div>
      <BottomTabBar />
      <Toaster />
    </div>
  );
}
