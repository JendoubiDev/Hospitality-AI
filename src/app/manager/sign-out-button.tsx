"use client";

import { signOut } from "@/lib/actions/auth";

export function SignOutButton() {
  return (
    <button
      onClick={() => signOut()}
      className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted transition-colors"
    >
      Sign Out
    </button>
  );
}
