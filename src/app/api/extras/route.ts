import { NextRequest, NextResponse } from "next/server";
import { getExtras } from "@/lib/data/extras";

export async function GET(request: NextRequest) {
  const propertyId = request.nextUrl.searchParams.get("propertyId");
  const extras = await getExtras(propertyId || undefined);
  return NextResponse.json(extras, {
    headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
  });
}
