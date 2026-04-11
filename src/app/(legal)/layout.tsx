import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav — same as landing page */}
      <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="mx-auto max-w-6xl px-6 flex items-center justify-between h-16">
          <Link href="/bedly" className="flex items-center gap-2">
            <span className="font-bold text-inherit">B</span>
            <span className="text-xl font-bold text-foreground tracking-tight">Bedly</span>
          </Link>
          <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <Link href="/bedly#how" className="hover:text-foreground transition-colors">How it works</Link>
            <Link href="/bedly#pricing" className="hover:text-foreground transition-colors">Pricing</Link>
            <Link href="/bedly#faq" className="hover:text-foreground transition-colors">FAQ</Link>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/manager/login">Sign In</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/signup">Get started</Link>
            </Button>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-3xl px-6 py-12">
        {children}
      </main>

      {/* Footer — same as landing page */}
      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-8">
            <div>
              <Link href="/bedly" className="flex items-center gap-2 mb-4">
                <span className="font-bold text-inherit">B</span>
                <span className="font-bold text-foreground">Bedly</span>
              </Link>
              <p className="text-sm text-muted-foreground">
                Direct booking system for B&Bs and small hotels.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-foreground text-sm mb-3">Product</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <Link href="/bedly#how" className="block hover:text-foreground">How it works</Link>
                <Link href="/bedly#pricing" className="block hover:text-foreground">Pricing</Link>
                <Link href="/bedly#faq" className="block hover:text-foreground">FAQ</Link>
              </div>
            </div>
            <div>
              <h4 className="font-semibold text-foreground text-sm mb-3">Get started</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <Link href="/signup" className="block hover:text-foreground">Create account</Link>
                <Link href="/setup" className="block hover:text-foreground">Setup wizard</Link>
                <Link href="/manager/login" className="block hover:text-foreground">Sign in</Link>
              </div>
            </div>
          </div>
          <Separator className="my-8" />
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              &copy; {new Date().getFullYear()} Bedly. All rights reserved.
            </p>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
              <Link href="/terms" className="hover:text-foreground">Terms</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
