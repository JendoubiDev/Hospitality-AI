import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  // TODO: Enable Supabase auth when env vars are configured
  // import { updateSession } from "@/lib/supabase/middleware";
  // return await updateSession(request);

  return NextResponse.next();
}

export const config = {
  matcher: ["/manager/:path*"],
};
