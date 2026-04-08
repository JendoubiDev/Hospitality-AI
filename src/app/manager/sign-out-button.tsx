"use client";

import { signOut } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  return (
    <Button variant="outline" size="sm" className="lg:hidden" onClick={() => signOut()}>
      Sign Out
    </Button>
  );
}
