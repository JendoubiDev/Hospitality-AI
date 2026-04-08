import BottomTabBar from "@/components/manager/BottomTabBar";
import Sidebar from "@/components/manager/Sidebar";
import { SignOutButton } from "./sign-out-button";
import { Separator } from "@/components/ui/separator";

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-40 bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-lg lg:max-w-full items-center justify-between px-4 lg:px-8 py-3">
            <div>
              <h1 className="text-lg font-bold text-foreground">Dashboard</h1>
              <p className="text-xs text-muted-foreground lg:hidden">Casa Serena</p>
            </div>
            <SignOutButton />
          </div>
          <Separator />
        </header>
        <main className="mx-auto max-w-lg lg:max-w-full lg:px-4 pb-20 lg:pb-8">{children}</main>
      </div>
      <BottomTabBar />
    </div>
  );
}
