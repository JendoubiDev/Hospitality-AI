import { NextRequest, NextResponse } from "next/server";
import { submitVerification } from "@/lib/actions/verification";
import { verifySchema } from "@/lib/validations";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    const rl = await rateLimit(`verify:${ip}`, 10, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const fieldMap: Record<string, string> = {
        frontPhoto: "Front of document",
        backPhoto: "Back of document",
        signature: "Digital signature",
        token: "Verification link",
      };
      const field = issue?.path[0] as string | undefined;
      const label = field ? (fieldMap[field] ?? field) : undefined;
      const errorMsg = label ? `${label}: ${issue!.message}` : (issue?.message ?? "Invalid input");
      return NextResponse.json({ error: errorMsg, field }, { status: 400 });
    }

    const result = await submitVerification(parsed.data.token, {
      docType: parsed.data.docType,
      docNumber: parsed.data.docNumber,
      nationality: parsed.data.nationality,
      frontPhoto: parsed.data.frontPhoto,
      backPhoto: parsed.data.backPhoto,
      signature: parsed.data.signature,
      houseRulesAccepted: parsed.data.houseRulesAccepted,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("[api/verify POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
