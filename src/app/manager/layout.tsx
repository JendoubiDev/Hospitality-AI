import BottomTabBar from "@/components/manager/BottomTabBar";
import { SignOutButton } from "./sign-out-button";
import { Separator } from "@/components/ui/separator";

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-lg font-bold text-foreground">Dashboard</h1>
            <p className="text-xs text-muted-foreground">Casa Serena</p>
          </div>
          <SignOutButton />
        </div>
        <Separator />
      </header>
      <main className="mx-auto max-w-lg pb-20">{children}</main>
      <BottomTabBar />
    </div>
  );
}
