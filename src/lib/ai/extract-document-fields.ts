import { aiProviderManager } from "./provider-manager";

export interface DocumentExtractionResult {
  firstName: string | null;
  lastName: string | null;
  sex: "M" | "F" | null;
  birthDate: string | null;         // YYYY-MM-DD
  birthPlaceCountry: string | null; // ISO 3166-1 alpha-2
  nationality: string | null;       // ISO 3166-1 alpha-2
  docType: "passport" | "identity_card" | "drivers_license" | "residence_permit" | null;
  docNumber: string | null;
  docIssuingCountry: string | null; // ISO 3166-1 alpha-2
  confidence: "high" | "medium" | "low";
}

function buildImagePart(base64: string) {
  const [meta, data] = base64.split(",");
  const mimeType = meta.match(/data:(.*?);/)?.[1] || "image/jpeg";
  return { type: "image" as const, image: `data:${mimeType};base64,${data}` };
}

/**
 * Extracts all compliance fields from an identity document photo.
 * Focused on data extraction for TULPS/Alloggiati/ROS-1000 registration —
 * distinct from verifyDocument() which does name-match verification.
 *
 * Soft-fail: on any AI error returns all-null fields with confidence "low"
 * so the caller can fall through to manual entry.
 */
export async function extractDocumentFields(
  frontBase64: string,
  backBase64: string | null,
): Promise<DocumentExtractionResult> {
  const images: { type: "image"; image: string }[] = [];
  if (frontBase64?.startsWith("data:")) images.push(buildImagePart(frontBase64));
  if (backBase64?.startsWith("data:")) images.push(buildImagePart(backBase64));

  const nullResult: DocumentExtractionResult = {
    firstName: null, lastName: null, sex: null, birthDate: null,
    birthPlaceCountry: null, nationality: null, docType: null,
    docNumber: null, docIssuingCountry: null, confidence: "low",
  };

  if (images.length === 0) return nullResult;

  try {
    const result = await aiProviderManager.generateText({
      feature: "document-extraction",
      context: { imageCount: images.length },
      maxOutputTokens: 512,
      messages: [
        {
          role: "user",
          content: [
            ...images,
            {
              type: "text",
              text: `Extract identity document fields for Italian police registration (Alloggiati Web / TULPS).
Respond ONLY with valid JSON, no other text:

{
  "documentDetected": true/false,
  "imageQuality": "good" | "poor" | "unreadable",
  "firstName": "given name(s) or null",
  "lastName": "surname/family name or null",
  "sex": "M" | "F" | null,
  "birthDate": "YYYY-MM-DD or null",
  "birthPlaceCountry": "ISO 3166-1 alpha-2 country code of birth country or null",
  "nationality": "ISO 3166-1 alpha-2 nationality code or null",
  "docType": "passport" | "identity_card" | "drivers_license" | "residence_permit" | null,
  "docNumber": "document number as printed, no spaces or null",
  "docIssuingCountry": "ISO 3166-1 alpha-2 country code of issuing authority or null"
}

Rules:
- Use ISO 3166-1 alpha-2 codes (IT, DE, FR, etc.) for all country fields
- For Italian carta d'identità: docType = "identity_card"
- For European passports: docType = "passport"
- If a field is not visible or unreadable, return null for that field
- Return null for any field you are not confident about — partial extraction is preferred over hallucination`,
            },
          ],
        },
      ],
    });

    if (!result.text) {
      console.warn("[extract-doc] AI returned empty text — finishReason:", result.finishReason, "usage:", result.usage);
      return nullResult;
    }
    // DIAG: log raw AI response so we can see what Claude actually returned
    // when the form arrives empty. Remove once root cause is identified.
    console.warn("[extract-doc DIAG] raw result.text:", result.text);
    const jsonMatch = result.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.warn("[extract-doc DIAG] regex match failed — no JSON object found in text");
      return nullResult;
    }
    console.warn("[extract-doc DIAG] matched JSON:", jsonMatch[0]);

    let p;
    try {
      p = JSON.parse(jsonMatch[0]);
    } catch (parseErr) {
      console.warn("[extract-doc DIAG] JSON.parse failed:", parseErr instanceof Error ? parseErr.message : parseErr);
      return nullResult;
    }
    console.warn("[extract-doc DIAG] parsed object keys:", Object.keys(p), "values sample:", { firstName: p.firstName, docNumber: p.docNumber, nationality: p.nationality, docType: p.docType });
    // Bail ONLY if Claude explicitly said no document was visible. A missing
    // `documentDetected` field (Sonnet 4 sometimes omits booleans it
    // considers self-evident) is NOT a bail signal — we still trust the
    // extracted fields below. Without this leniency the route swallows
    // every successful extraction and the wizard form arrives empty.
    if (p.documentDetected === false) return { ...nullResult, confidence: "low" };

    const extracted: DocumentExtractionResult = {
      firstName: p.firstName ?? null,
      lastName: p.lastName ?? null,
      sex: p.sex === "M" || p.sex === "F" ? p.sex : null,
      birthDate: typeof p.birthDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.birthDate) ? p.birthDate : null,
      birthPlaceCountry: typeof p.birthPlaceCountry === "string" ? p.birthPlaceCountry.toUpperCase().slice(0, 2) || null : null,
      nationality: typeof p.nationality === "string" ? p.nationality.toUpperCase().slice(0, 2) || null : null,
      docType: ["passport", "identity_card", "drivers_license", "residence_permit"].includes(p.docType) ? p.docType : null,
      docNumber: typeof p.docNumber === "string" ? p.docNumber.replace(/\s/g, "") || null : null,
      docIssuingCountry: typeof p.docIssuingCountry === "string" ? p.docIssuingCountry.toUpperCase().slice(0, 2) || null : null,
      confidence: "low",
    };

    const nonNullCount = [
      extracted.firstName, extracted.lastName, extracted.sex,
      extracted.birthDate, extracted.birthPlaceCountry, extracted.nationality,
      extracted.docType, extracted.docNumber, extracted.docIssuingCountry,
    ].filter(Boolean).length;

    extracted.confidence =
      p.imageQuality === "good" && nonNullCount >= 7
        ? "high"
        : nonNullCount >= 4
        ? "medium"
        : "low";

    return extracted;
  } catch (err) {
    console.error("[extract-doc] AI extraction failed:", err);
    return nullResult;
  }
}
