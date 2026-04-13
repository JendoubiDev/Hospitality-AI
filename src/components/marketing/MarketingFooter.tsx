import Link from "next/link";
import { Separator } from "@/components/ui/separator";
import { LogoFull } from "@/components/Logo";

export function MarketingFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
          {/* Logo + tagline */}
          <div className="col-span-2 md:col-span-1">
            <Link href="/bedly" className="mb-4 inline-block" aria-label="Bedly home">
              <LogoFull />
            </Link>
            <p className="text-sm text-muted-foreground">
              Direct booking system for B&Bs and small hotels.
            </p>
          </div>

          {/* Bedly */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Bedly</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <Link href="/bedly#pricing" className="block hover:text-foreground">Pricing</Link>
              <Link href="/bedly#how" className="block hover:text-foreground">How it works</Link>
              <Link href="/bedly#faq" className="block hover:text-foreground">FAQ</Link>
              <Link href="/signup" className="block hover:text-foreground">Sign up free</Link>
            </div>
          </div>

          {/* Features */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Features</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <Link href="/bedly#how" className="block hover:text-foreground">Booking widget</Link>
              <Link href="/bedly#how" className="block hover:text-foreground">Smart dashboard</Link>
              <Link href="/bedly#how" className="block hover:text-foreground">AI concierge</Link>
              <Link href="/bedly#how" className="block hover:text-foreground">Guest CRM</Link>
              <Link href="/bedly#how" className="block hover:text-foreground">Mobile app</Link>
            </div>
          </div>

          {/* Resources */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Resources</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <Link href="/partners" className="block hover:text-foreground">Partner program</Link>
              <Link href="/services" className="block hover:text-foreground">Website service</Link>
              <Link href="/setup" className="block hover:text-foreground">Setup wizard</Link>
              <Link href="/book/00000000-0000-0000-0000-000000000001" className="block hover:text-foreground">Live demo</Link>
            </div>
          </div>

          {/* Support */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Support</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <a href="mailto:hello@bedly.io" className="block hover:text-foreground">Contact us</a>
              <Link href="/bedly#faq" className="block hover:text-foreground">Help center</Link>
              <Link href="/privacy" className="block hover:text-foreground">Privacy policy</Link>
              <Link href="/terms" className="block hover:text-foreground">Terms of service</Link>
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
