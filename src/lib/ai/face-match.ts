import { aiProviderManager } from "./provider-manager";

export interface FaceMatchResult {
  /** 0.0 – 1.0 — AI similarity between the selfie face and the doc face. */
  score: number;
  /**
   * pass    — selfie face matches the doc face above the threshold
   * fail    — clear mismatch (different people)
   * review  — low quality / occluded / ambiguous → defer to host
   */
  verdict: "pass" | "fail" | "review";
  /** Free-text reason from the model — surfaced to host on the review card. */
  notes: string | null;
}

const NULL_RESULT: FaceMatchResult = {
  score: 0,
  verdict: "review",
  notes: null,
};

const PASS_THRESHOLD = 0.75;
const FAIL_THRESHOLD = 0.4;

function buildImagePart(base64: string) {
  const [meta, data] = base64.split(",");
  const mimeType = meta.match(/data:(.*?);/)?.[1] || "image/jpeg";
  return { type: "image" as const, image: `data:${mimeType};base64,${data}` };
}

/**
 * Compare the face on the selfie with the face printed on the document.
 *
 * Returns a confidence score + a pass/fail/review verdict. The cron
 * release-access uses the verdict to gate smart-lock code issuance:
 *   pass   → auto-approve (face_verified = true, face_verified_by = 'ai')
 *   fail   → block + host review required
 *   review → block + host review required
 *
 * Soft-fail: any AI error returns a 'review' verdict with score 0 so
 * the system falls through to host approval, never 5xx.
 *
 * Required by IT ministerial circular 2024-11-18 (TULPS Art. 109).
 */
export async function compareFaceWithDocument(
  docFrontBase64: string,
  selfieBase64: string,
): Promise<FaceMatchResult> {
  if (!docFrontBase64?.startsWith("data:") || !selfieBase64?.startsWith("data:")) {
    return NULL_RESULT;
  }

  try {
    const result = await aiProviderManager.generateText({
      feature: "face-match",
      context: {},
      messages: [
        {
          role: "user",
          content: [
            buildImagePart(docFrontBase64),
            buildImagePart(selfieBase64),
            {
              type: "text",
              text: `You are verifying identity for legal check-in (Italy, TULPS Art. 109).

Two images attached:
1. First image: an identity document (passport / ID card / driver's license / residence permit) showing a face photo
2. Second image: a selfie taken by the person checking in, ideally holding the document

Task: compare the face printed on the document (image 1) with the face of the person in the selfie (image 2). Decide if they are the same person.

Respond ONLY with valid JSON, no other text:

{
  "score": 0.0 to 1.0,
  "verdict": "pass" | "fail" | "review",
  "notes": "short reason or null"
}

Rules:
- score: estimated similarity. 1.0 = certain match, 0.0 = certain different person
- verdict:
    "pass"   only if you are confident the faces are the same person
    "fail"   only if you are confident they are different people
    "review" if image quality is poor, face occluded, sunglasses, low light, or you are unsure
- Prefer "review" over guessing. False positives expose the host to legal liability.
- Notes: 1 short sentence explaining the verdict (e.g. "facial features match", "different hairline and nose", "selfie face occluded by sunglasses")`,
            },
          ],
        },
      ],
    });

    const jsonMatch = result.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return NULL_RESULT;
    const p = JSON.parse(jsonMatch[0]);

    const rawScore = typeof p.score === "number" ? p.score : 0;
    const score = Math.max(0, Math.min(1, rawScore));

    let verdict: FaceMatchResult["verdict"];
    if (p.verdict === "pass" && score >= PASS_THRESHOLD) verdict = "pass";
    else if (p.verdict === "fail" || score <= FAIL_THRESHOLD) verdict = "fail";
    else verdict = "review";

    return {
      score,
      verdict,
      notes: typeof p.notes === "string" ? p.notes.slice(0, 200) : null,
    };
  } catch {
    return NULL_RESULT;
  }
}
