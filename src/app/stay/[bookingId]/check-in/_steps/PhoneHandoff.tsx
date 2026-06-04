"use client";

// RequirePhone moved to a shared location so both the main check-in wizard
// and the companion /guest-doc/[token] wizard can gate desktop access behind
// the mandatory phone QR handoff (#pilot). Re-exported here to keep the
// existing import path + PhoneHandoff.test.tsx working unchanged.
export { RequirePhone, isLikelyDesktop } from "@/components/portal/RequirePhone";
