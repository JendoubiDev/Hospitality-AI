import { NextRequest, NextResponse } from "next/server";
import { submitVerification } from "@/lib/actions/verification";

export async function POST(request: NextRequest) {
  const body = await request.json();

  const result = await submitVerification(body.token, {
    docType: body.docType,
    docNumber: body.docNumber,
    nationality: body.nationality,
    frontPhoto: body.frontPhoto,
    backPhoto: body.backPhoto,
    signature: body.signature,
    houseRulesAccepted: body.houseRulesAccepted,
  });

  return NextResponse.json(result);
}
