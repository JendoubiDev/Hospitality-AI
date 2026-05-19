/**
 * Mock-based tests for the Claude Vision extract-document-fields helper
 * (#243 + #237). The real call goes to Anthropic's vision endpoint —
 * these tests stub the provider manager so no network is hit and the
 * happy / fallback / hallucination paths are pinned.
 */

import { describe, expect, it, vi, beforeEach } from "vitest";

// vi.hoisted so the mock is in scope when vi.mock executes (it's hoisted
// to the top of the file too). Without it the factory closes over
// `generateTextMock` before it's defined.
const { generateTextMock } = vi.hoisted(() => ({ generateTextMock: vi.fn() }));

vi.mock("../provider-manager", () => ({
  aiProviderManager: {
    generateText: generateTextMock,
  },
}));

// Import AFTER the mock is registered so the module picks it up.
import { extractDocumentFields } from "../extract-document-fields";

const PASSPORT_PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

beforeEach(() => {
  generateTextMock.mockReset();
});

describe("extractDocumentFields", () => {
  it("happy path: high-confidence extraction maps every field", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        documentDetected: true,
        imageQuality: "good",
        firstName: "Mario",
        lastName: "Rossi",
        sex: "M",
        birthDate: "1990-01-15",
        birthPlaceCountry: "IT",
        nationality: "IT",
        docType: "passport",
        docNumber: "YA1234567",
        docIssuingCountry: "IT",
      }),
    });

    const res = await extractDocumentFields(PASSPORT_PHOTO, null);

    expect(res.firstName).toBe("Mario");
    expect(res.lastName).toBe("Rossi");
    expect(res.sex).toBe("M");
    expect(res.birthDate).toBe("1990-01-15");
    expect(res.nationality).toBe("IT");
    expect(res.docType).toBe("passport");
    expect(res.docNumber).toBe("YA1234567");
    expect(res.confidence).toBe("high");
  });

  it("partial extraction: only some fields filled → medium confidence", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        documentDetected: true,
        imageQuality: "good",
        firstName: "Sofia",
        lastName: "Garcia",
        sex: null,
        birthDate: "1992-06-20",
        birthPlaceCountry: null,
        nationality: "ES",
        docType: "passport",
        docNumber: null,
        docIssuingCountry: "ES",
      }),
    });

    const res = await extractDocumentFields(PASSPORT_PHOTO, null);

    expect(res.firstName).toBe("Sofia");
    expect(res.docNumber).toBeNull();
    expect(res.birthPlaceCountry).toBeNull();
    // 6 non-null fields → medium per the rubric
    expect(res.confidence).toBe("medium");
  });

  it("documentDetected=false → all-null result with low confidence (soft-fail)", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        documentDetected: false,
        imageQuality: "unreadable",
      }),
    });

    const res = await extractDocumentFields(PASSPORT_PHOTO, null);

    expect(res.firstName).toBeNull();
    expect(res.docNumber).toBeNull();
    expect(res.confidence).toBe("low");
  });

  it("invalid date format from AI → drops the field instead of crashing", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        documentDetected: true,
        imageQuality: "good",
        firstName: "Mario",
        birthDate: "Jan 15, 1990", // not YYYY-MM-DD
        nationality: "IT",
        docType: "passport",
        docNumber: "X1",
      }),
    });

    const res = await extractDocumentFields(PASSPORT_PHOTO, null);

    // birthDate dropped, other fields preserved
    expect(res.birthDate).toBeNull();
    expect(res.firstName).toBe("Mario");
    expect(res.docNumber).toBe("X1");
  });

  it("doc number with spaces → stripped", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        documentDetected: true,
        imageQuality: "good",
        firstName: "Sofia",
        lastName: "Garcia",
        nationality: "ES",
        birthDate: "1992-06-20",
        docType: "passport",
        docNumber: "AB 1234 567",
        docIssuingCountry: "ES",
      }),
    });

    const res = await extractDocumentFields(PASSPORT_PHOTO, null);
    expect(res.docNumber).toBe("AB1234567");
  });

  it("country codes normalized to ISO-2 uppercase", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        documentDetected: true,
        imageQuality: "good",
        firstName: "Test",
        birthDate: "1990-01-01",
        nationality: "it", // lowercase
        birthPlaceCountry: "ita", // 3-letter
        docType: "passport",
        docNumber: "X",
        docIssuingCountry: "IT",
      }),
    });

    const res = await extractDocumentFields(PASSPORT_PHOTO, null);
    expect(res.nationality).toBe("IT");
    // 3-letter sliced to 2
    expect(res.birthPlaceCountry).toBe("IT");
  });

  it("unknown docType from AI → dropped (avoid hallucination leakage)", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        documentDetected: true,
        imageQuality: "good",
        firstName: "Test",
        birthDate: "1990-01-01",
        nationality: "IT",
        docType: "school_id", // not in our enum
        docNumber: "X",
      }),
    });

    const res = await extractDocumentFields(PASSPORT_PHOTO, null);
    expect(res.docType).toBeNull();
  });

  it("AI returns malformed JSON → all-null result (soft-fail)", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: "I cannot read the document. Please try again.",
    });

    const res = await extractDocumentFields(PASSPORT_PHOTO, null);
    expect(res.firstName).toBeNull();
    expect(res.confidence).toBe("low");
  });

  it("AI throws → all-null result (soft-fail, no 5xx to caller)", async () => {
    generateTextMock.mockRejectedValueOnce(new Error("Anthropic timeout"));

    const res = await extractDocumentFields(PASSPORT_PHOTO, null);
    expect(res.firstName).toBeNull();
    expect(res.confidence).toBe("low");
  });

  it("AI returns undefined text → all-null result (soft-fail, no TypeError)", async () => {
    generateTextMock.mockResolvedValueOnce({ text: undefined, finishReason: "stop", usage: {} });

    const res = await extractDocumentFields(PASSPORT_PHOTO, null);
    expect(res.firstName).toBeNull();
    expect(res.confidence).toBe("low");
  });

  it("no images → returns null result without calling AI", async () => {
    const res = await extractDocumentFields("", null);
    expect(generateTextMock).not.toHaveBeenCalled();
    expect(res.confidence).toBe("low");
  });

  it("front + back: both images passed to the AI", async () => {
    generateTextMock.mockResolvedValueOnce({
      text: JSON.stringify({
        documentDetected: true,
        imageQuality: "good",
        firstName: "X",
        birthDate: "1990-01-01",
        nationality: "IT",
        docType: "identity_card",
        docNumber: "C1",
      }),
    });

    const back = "data:image/png;base64,iVBORw0KGgo=";
    await extractDocumentFields(PASSPORT_PHOTO, back);

    const call = generateTextMock.mock.calls[0]?.[0];
    const userMessage = call.messages[0].content;
    // First two parts should be the images.
    const imageParts = userMessage.filter((p: { type: string }) => p.type === "image");
    expect(imageParts).toHaveLength(2);
  });
});
