import { CompareFacesCommand, RekognitionClient } from "@aws-sdk/client-rekognition";

export interface RekognitionFaceMatchRaw {
  /** 0.0 – 1.0 — best-face similarity returned by Rekognition. */
  score: number;
}

const REGION = process.env.AWS_REGION || "eu-central-1";

/**
 * Whether the Rekognition provider can run in this environment.
 * Returns false when AWS creds are missing so the orchestrator can fall
 * through to claude-only without surfacing a misleading "AWS error".
 */
export function rekognitionAvailable(): boolean {
  return Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
}

let _client: RekognitionClient | null = null;
function client(): RekognitionClient {
  if (!_client) _client = new RekognitionClient({ region: REGION });
  return _client;
}

/** Strip the `data:image/...;base64,` prefix and decode to bytes. */
function decodeDataUrl(dataUrl: string): Uint8Array | null {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return null;
  try {
    return Buffer.from(dataUrl.slice(comma + 1), "base64");
  } catch {
    return null;
  }
}

/**
 * AWS Rekognition `CompareFaces` — purpose-built facial similarity. Returns
 * a similarity score 0.0–1.0 derived from the best matching face pair.
 *
 * Returns null on missing creds, decode error, no faces detected, or AWS
 * failure. The orchestrator treats null as "Rekognition has no opinion"
 * and falls through to Claude's verdict.
 */
export async function compareWithRekognition(
  docFrontBase64: string,
  selfieBase64: string,
): Promise<RekognitionFaceMatchRaw | null> {
  if (!rekognitionAvailable()) return null;

  const sourceBytes = decodeDataUrl(selfieBase64);
  const targetBytes = decodeDataUrl(docFrontBase64);
  if (!sourceBytes || !targetBytes) return null;

  try {
    const out = await client().send(
      new CompareFacesCommand({
        SourceImage: { Bytes: sourceBytes },
        TargetImage: { Bytes: targetBytes },
        // We filter client-side based on FACE_MATCH_REK_PASS_THRESHOLD so
        // the API still returns near-miss matches for the audit log.
        SimilarityThreshold: 0,
        QualityFilter: "AUTO",
      }),
    );

    const best = out.FaceMatches?.reduce<number>((acc, m) => Math.max(acc, m.Similarity ?? 0), 0) ?? 0;
    return { score: Math.max(0, Math.min(1, best / 100)) };
  } catch (err) {
    console.error("[face-match-rekognition] CompareFaces failed", err);
    return null;
  }
}
