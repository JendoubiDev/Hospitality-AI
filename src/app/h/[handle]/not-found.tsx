import Link from "next/link";
import { LogoFull } from "@/components/Logo";

// Explicit not-found.tsx so /h/<unknown-handle> returns a real 404 status
// (Next.js renders this when notFound() is thrown from page.tsx). Without
// the file the framework falls through to a generic 200-with-fallback
// response — confirmed in production via curl on 2026-05-07.
export default function HostHubNotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="shrink-0">
        <div className="flex items-center justify-between px-6 lg:px-12 h-16">
          <Link href="/" aria-label="Bedly home" className="flex items-center">
            <LogoFull />
          </Link>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="text-center space-y-4 max-w-md">
          <h1 className="text-4xl font-bold text-foreground">404</h1>
          <p className="text-base text-muted-foreground">
            We couldn&apos;t find that host.
          </p>
          <Link
            href="/"
            className="inline-block text-sm font-medium text-primary hover:underline"
          >
            Back to bedly.io
          </Link>
        </div>
      </main>
    </div>
  );
}
