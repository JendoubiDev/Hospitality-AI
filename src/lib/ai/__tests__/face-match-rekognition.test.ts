/**
 * Tests for the AWS Rekognition face-match provider (#252). Mocks the
 * RekognitionClient.send so no real AWS call is made.
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const { sendMock } = vi.hoisted(() => ({ sendMock: vi.fn() }));

vi.mock("@aws-sdk/client-rekognition", () => ({
  // Vitest 4 requires construct-able mocks to be declared as class / function
  // (arrow fns aren't constructors). We don't care about the constructor args,
  // only that `new RekognitionClient(...)` returns an object whose `send`
  // we can stub.
  RekognitionClient: class {
    send = sendMock;
  },
  CompareFacesCommand: class {
    constructor(public input: unknown) {}
  },
}));

import { compareWithRekognition, rekognitionAvailable } from "../face-match-rekognition";

const DOC_PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
const SELFIE_PHOTO = "data:image/jpeg;base64,iVBORw0KGgo=";

const originalEnv = { ...process.env };

beforeEach(() => {
  sendMock.mockReset();
  process.env.AWS_ACCESS_KEY_ID = "AKIAFAKEFAKEFAKE";
  process.env.AWS_SECRET_ACCESS_KEY = "fake-secret";
  process.env.AWS_REGION = "eu-central-1";
});

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("compareWithRekognition", () => {
  it("returns the best similarity normalized to 0..1", async () => {
    sendMock.mockResolvedValueOnce({
      FaceMatches: [{ Similarity: 87 }, { Similarity: 92 }, { Similarity: 60 }],
    });
    const res = await compareWithRekognition(DOC_PHOTO, SELFIE_PHOTO);
    expect(res?.score).toBeCloseTo(0.92, 5);
  });

  it("returns score 0 when no faces are matched (no throw)", async () => {
    sendMock.mockResolvedValueOnce({ FaceMatches: [] });
    const res = await compareWithRekognition(DOC_PHOTO, SELFIE_PHOTO);
    expect(res?.score).toBe(0);
  });

  it("returns null when AWS throws (soft-fail)", async () => {
    sendMock.mockRejectedValueOnce(new Error("ProvisionedThroughputExceeded"));
    const res = await compareWithRekognition(DOC_PHOTO, SELFIE_PHOTO);
    expect(res).toBeNull();
  });

  it("returns null when AWS creds are missing", async () => {
    delete process.env.AWS_ACCESS_KEY_ID;
    const res = await compareWithRekognition(DOC_PHOTO, SELFIE_PHOTO);
    expect(res).toBeNull();
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("returns null on malformed data URLs (no comma)", async () => {
    const res = await compareWithRekognition("not-a-data-url", SELFIE_PHOTO);
    expect(res).toBeNull();
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("clamps oversized similarity into [0,1]", async () => {
    // AWS shouldn't return > 100, but be defensive.
    sendMock.mockResolvedValueOnce({ FaceMatches: [{ Similarity: 150 }] });
    const res = await compareWithRekognition(DOC_PHOTO, SELFIE_PHOTO);
    expect(res?.score).toBe(1);
  });
});

describe("rekognitionAvailable", () => {
  it("true when both AWS env vars are set", () => {
    expect(rekognitionAvailable()).toBe(true);
  });

  it("false when either env var is missing", () => {
    delete process.env.AWS_SECRET_ACCESS_KEY;
    expect(rekognitionAvailable()).toBe(false);
  });
});
