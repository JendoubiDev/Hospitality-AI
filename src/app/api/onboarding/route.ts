import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "This onboarding path is no longer supported. Please use /setup." },
    { status: 410 }
  );
}
