"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LogoFull } from "@/components/Logo";

interface NavLink {
  label: string;
  href: string;
}

interface MarketingNavProps {
  links?: NavLink[];
}

const DEFAULT_LINKS: NavLink[] = [
  { label: "How it works", href: "/bedly#how" },
  { label: "Pricing", href: "/bedly#pricing" },
  { label: "Partners", href: "/partners" },
  { label: "Services", href: "/services" },
];

export function MarketingNav({ links = DEFAULT_LINKS }: MarketingNavProps) {
  return (
    <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
      <div className="mx-auto max-w-6xl px-6 flex items-center justify-between h-16">
        <Link href="/bedly" aria-label="Bedly home">
          <LogoFull />
        </Link>
        <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-foreground transition-colors">
              {link.label}
            </Link>
          ))}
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
  );
}
