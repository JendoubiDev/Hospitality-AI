import { describe, it, expect, vi, beforeEach } from "vitest";

// Capture what gets sent to Resend so we can assert the rendered HTML + subject.
const sendMock = vi.fn().mockResolvedValue({ id: "email_1" });
vi.mock("../resend", () => ({
  resend: { emails: { send: (args: unknown) => sendMock(args) } },
}));
// PDF generation is irrelevant here and pulls in heavy deps — stub it.
vi.mock("@/lib/pdf/receipt", () => ({
  generateReceiptPdf: vi.fn().mockResolvedValue(undefined),
}));

const { sendPaymentReceipt } = await import("../payment-receipt");

const baseData = {
  guestName: "Nadia",
  guestEmail: "nadia@example.com",
  bookingRef: "CS-TEST01",
  roomName: "Moon",
  checkIn: "2026-07-16",
  checkOut: "2026-07-17",
  nights: 1,
  total: 1,
  paid: 1,
  extras: [],
  paymentMethod: "card",
  stripeId: "pi_test",
  propertyName: "Orange Blossom",
  propertyAddress: "Osio Sotto",
  vatRate: 0,
};

function lastHtml(): string {
  return (sendMock.mock.calls.at(-1)?.[0] as { html: string }).html;
}
function lastSubject(): string {
  return (sendMock.mock.calls.at(-1)?.[0] as { subject: string }).subject;
}

beforeEach(() => sendMock.mockClear());

describe("payment receipt localization", () => {
  it("renders Italian copy when language is 'it'", async () => {
    await sendPaymentReceipt({ ...baseData, language: "it" });
    const html = lastHtml();
    expect(html).toContain('lang="it"');
    expect(html).toContain("Pagamento ricevuto");
    expect(html).toContain("Ricevuta di pagamento");
    expect(html).toContain("Totale pagato");
    expect(html).toContain("Carta"); // localized payment method
    expect(html).toContain("notte"); // 1 night, singular
    expect(lastSubject()).toContain("Ricevuta di pagamento");
    // No leftover English labels from the previously-hardcoded template
    expect(html).not.toContain("Payment Received");
    expect(html).not.toContain("Total Paid");
  });

  it("falls back to English for missing/unknown language", async () => {
    await sendPaymentReceipt({ ...baseData, language: null });
    const html = lastHtml();
    expect(html).toContain('lang="en"');
    expect(html).toContain("Payment Received");
    expect(html).toContain("Total Paid");
  });
});
