import { aiProviderManager } from "./provider-manager";

export interface ClaudeFaceMatchRaw {
  /** 0.0 – 1.0 — Claude's own similarity guess. */
  score: number;
  /** Claude's verdict before being combined with Didit. */
  verdict: "pass" | "fail" | "review";
  /** Free-text reason — surfaced to the host on the review card. */
  notes: string | null;
}

const NULL_RESULT: ClaudeFaceMatchRaw = { score: 0, verdict: "review", notes: null };

function buildImagePart(base64: string) {
  const [meta, data] = base64.split(",");
  const mimeType = meta.match(/data:(.*?);/)?.[1] || "image/jpeg";
  return { type: "image" as const, image: `data:${mimeType};base64,${data}` };
}

/**
 * Claude Vision face-match. Returns a structured verdict + score + notes.
 *
 * In didit mode the orchestrator uses Claude primarily for the qualitative
 * `notes` (liveness, occlusion, lighting) — the authoritative score comes
 * from Didit. In claude-only mode this is the sole signal.
 *
 * Soft-fail: any error returns NULL_RESULT (verdict "review", score 0)
 * so the caller never has to handle a thrown exception.
 */
export async function compareWithClaude(
  docFrontBase64: string,
  selfieBase64: string,
): Promise<ClaudeFaceMatchRaw> {
  try {
    const result = await aiProviderManager.generateText({
      feature: "face-match",
      allowFallback: false, // guest selfie + ID images must never fail over to a non-contracted provider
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
2. Second image: a selfie of the person checking in. The document is NOT expected to be visible in this image — only the person's face. Ignore any background, accessories, or other people in frame.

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

    if (!result.text) return NULL_RESULT;
    const jsonMatch = result.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return NULL_RESULT;
    const p = JSON.parse(jsonMatch[0]);

    const rawScore = typeof p.score === "number" ? p.score : 0;
    const score = Math.max(0, Math.min(1, rawScore));
    const verdict: ClaudeFaceMatchRaw["verdict"] =
      p.verdict === "pass" || p.verdict === "fail" ? p.verdict : "review";

    return {
      score,
      verdict,
      notes: typeof p.notes === "string" ? p.notes.slice(0, 200) : null,
    };
  } catch {
    return NULL_RESULT;
  }
}
