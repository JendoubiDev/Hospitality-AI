import { NextResponse } from "next/server";

/**
 * Soft-disabled alongside the auth-v2 migration. The previous implementation
 * re-authed the user with their password before changing email, but password
 * sign-in has been removed. The follow-up PR will restore this endpoint using
 * an OTP re-auth challenge against the user's current email.
 */
export async function POST() {
  return NextResponse.json(
    { error: "Email change is temporarily disabled while auth is migrated to OTP re-auth." },
    { status: 410 }
  );
}
