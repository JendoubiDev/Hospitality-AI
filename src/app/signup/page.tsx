"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

// Signup is unified into /login (email-first + OTP, see auth v2 spec). This
// page preserves inbound marketing links and, when the visitor arrived via a
// "Start with Pro" CTA (?plan=pro), persists that intent in a cookie so it can
// be surfaced as an "Activate Bedly Pro" nudge in Settings → Billing after
// login + setup.
function SignupRedirect() {
  const router = useRouter();
  const params = useSearchParams();
  useEffect(() => {
    if (params.get("plan") === "pro") {
      document.cookie = "bedly_plan_intent=pro; path=/; max-age=2592000; samesite=lax";
    }
    router.replace("/login");
  }, [params, router]);
  return null;
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupRedirect />
    </Suspense>
  );
}
