import { NextResponse } from "next/server";
import { getExtras } from "@/lib/data/extras";

export async function GET() {
  const extras = await getExtras();
  return NextResponse.json(extras);
}
