import { NextRequest, NextResponse } from "next/server";
import { submitVerification } from "@/lib/actions/verification";
import { verifySchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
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
