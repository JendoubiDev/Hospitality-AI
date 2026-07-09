import { aiProviderManager } from "./provider-manager";

export interface DocumentVerificationResult {
  valid: boolean;
  confidence: "high" | "medium" | "low";
  extractedData: {
    fullName: string | null;
    documentNumber: string | null;
    nationality: string | null;
    dateOfBirth: string | null;
    expiryDate: string | null;
    documentType: string | null;
  };
  checks: {
    nameMatch: boolean;
    documentNotExpired: boolean;
    imageQuality: "good" | "poor" | "unreadable";
    documentDetected: boolean;
  };
  issues: string[];
  requiresManualReview: boolean;
}

function buildImagePart(base64: string) {
  const [meta, data] = base64.split(",");
  const mimeType = meta.match(/data:(.*?);/)?.[1] || "image/jpeg";
  return {
    type: "image" as const,
    image: `data:${mimeType};base64,${data}`,
  };
}

export async function verifyDocument(
  frontPhotoBase64: string,
  backPhotoBase64: string | null,
  guestName: string
): Promise<DocumentVerificationResult> {
  const images: { type: "image"; image: string }[] = [];

  if (frontPhotoBase64?.startsWith("data:")) {
    images.push(buildImagePart(frontPhotoBase64));
  }
  if (backPhotoBase64?.startsWith("data:")) {
    images.push(buildImagePart(backPhotoBase64));
  }

  if (images.length === 0) {
    return {
      valid: false,
      confidence: "low",
      extractedData: { fullName: null, documentNumber: null, nationality: null, dateOfBirth: null, expiryDate: null, documentType: null },
      checks: { nameMatch: false, documentNotExpired: false, imageQuality: "unreadable", documentDetected: false },
      issues: ["No valid image provided"],
      requiresManualReview: true,
    };
  }

  try {
    const result = await aiProviderManager.generateText({
      feature: "document-verification",
      allowFallback: false, // guest ID images must never fail over to a non-contracted provider
      context: { imageCount: images.length },
      messages: [
        {
          role: "user",
          content: [
            ...images,
            {
              type: "text",
              text: `Analyze this identity document image(s). The guest name on the booking is: "${guestName}".

Extract the following information and verify the document. Respond ONLY with valid JSON, no other text:

{
  "documentDetected": true/false,
  "imageQuality": "good" | "poor" | "unreadable",
  "documentType": "passport" | "id_card" | "driving_license" | "unknown",
  "fullName": "extracted name or null",
  "documentNumber": "extracted number or null",
  "nationality": "extracted nationality or null",
  "dateOfBirth": "YYYY-MM-DD or null",
  "expiryDate": "YYYY-MM-DD or null",
  "nameMatch": true/false (does the name on the document match or closely match "${guestName}"?),
  "documentExpired": true/false (is the expiry date in the past?),
  "issues": ["list of any problems found"]
}

Be strict: if the image is blurry, not a real document, or suspicious, set imageQuality to "poor" or "unreadable". If you can't read a field, set it to null.`,
            },
          ],
        },
      ],
    });

    if (!result.text) throw new Error("AI returned empty response");
    const jsonMatch = result.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON in response");

    const parsed = JSON.parse(jsonMatch[0]);

    const issues: string[] = parsed.issues || [];
    if (!parsed.nameMatch) issues.push(`Name mismatch: document says "${parsed.fullName}", booking says "${guestName}"`);
    if (parsed.documentExpired) issues.push("Document is expired");
    if (parsed.imageQuality === "poor") issues.push("Image quality is poor — may need retake");
    if (parsed.imageQuality === "unreadable") issues.push("Image is unreadable");
    if (!parsed.documentDetected) issues.push("No valid document detected in image");

    const valid =
      parsed.documentDetected &&
      parsed.nameMatch &&
      !parsed.documentExpired &&
      parsed.imageQuality === "good";

    const requiresManualReview =
      !parsed.documentDetected ||
      !parsed.nameMatch ||
      parsed.imageQuality !== "good";

    return {
      valid,
      confidence: parsed.imageQuality === "good" && parsed.nameMatch ? "high" : parsed.imageQuality === "poor" ? "medium" : "low",
      extractedData: {
        fullName: parsed.fullName,
        documentNumber: parsed.documentNumber,
        nationality: parsed.nationality,
        dateOfBirth: parsed.dateOfBirth,
        expiryDate: parsed.expiryDate,
        documentType: parsed.documentType,
      },
      checks: {
        nameMatch: !!parsed.nameMatch,
        documentNotExpired: !parsed.documentExpired,
        imageQuality: parsed.imageQuality || "unreadable",
        documentDetected: !!parsed.documentDetected,
      },
      issues,
      requiresManualReview,
    };
  } catch {
    return {
      valid: false,
      confidence: "low",
      extractedData: { fullName: null, documentNumber: null, nationality: null, dateOfBirth: null, expiryDate: null, documentType: null },
      checks: { nameMatch: false, documentNotExpired: false, imageQuality: "unreadable", documentDetected: false },
      issues: ["AI verification is temporarily unavailable"],
      requiresManualReview: true,
    };
  }
}
