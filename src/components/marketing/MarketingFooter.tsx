import Link from "next/link";
import { Separator } from "@/components/ui/separator";
import { LogoFull } from "@/components/Logo";

export function MarketingFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-8">
          <div>
            <Link href="/bedly" className="mb-4 inline-block" aria-label="Bedly home">
              <LogoFull />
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
              <Link href="/partners" className="block hover:text-foreground">Partners</Link>
              <Link href="/services" className="block hover:text-foreground">Website service</Link>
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
  );
}
