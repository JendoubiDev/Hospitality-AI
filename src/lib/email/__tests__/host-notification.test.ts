import { describe, it, expect, vi, beforeEach } from "vitest";

const sendMock = vi.fn().mockResolvedValue({ id: "email_1" });
vi.mock("../resend", () => ({
  resend: { emails: { send: (args: unknown) => sendMock(args) } },
}));

const { sendHostBookingEmail, sendHostMessageEmail, sendHostCancellationEmail, sendHostReviewEmail } = await import("../host-notification");

function last(): { html: string; subject: string; to: string } {
  return sendMock.mock.calls.at(-1)?.[0] as { html: string; subject: string; to: string };
}

beforeEach(() => sendMock.mockClear());

describe("host notification emails", () => {
  it("renders the booking email in Italian", async () => {
    await sendHostBookingEmail({
      to: "host@example.com",
      language: "it",
      hostName: "Nadia",
      propertyName: "Orange Blossom",
      guestName: "Mario Rossi",
      roomName: "Moon",
      bookingRef: "CS-TEST",
      bookingId: "b1",
    });
    const { html, subject, to } = last();
    expect(to).toBe("host@example.com");
    expect(html).toContain('lang="it"');
    expect(html).toContain("Hai una nuova prenotazione");
    expect(html).toContain("Mario Rossi");
    expect(html).toContain("/manager/bookings/b1");
    expect(subject).toContain("Nuova prenotazione");
    expect(html).not.toContain("You have a new booking");
  });

  it("renders the message email and escapes the preview", async () => {
    await sendHostMessageEmail({
      to: "host@example.com",
      language: "it",
      hostName: "Nadia",
      propertyName: "Orange Blossom",
      guestName: "Mario",
      preview: "Ciao <script>alert(1)</script>",
      bookingId: "b1",
    });
    const { html, subject } = last();
    expect(html).toContain("Nuovo messaggio dall'ospite");
    expect(html).toContain("&lt;script&gt;"); // escaped, not raw
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(subject).toContain("Nuovo messaggio da Mario");
  });

  it("falls back to English for unknown locale", async () => {
    await sendHostBookingEmail({
      to: "h@e.com", language: null, propertyName: "P", guestName: "G",
      roomName: "R", bookingRef: "X", bookingId: "b2",
    });
    expect(last().html).toContain("You have a new booking");
  });

  it("renders the cancellation email in Italian", async () => {
    await sendHostCancellationEmail({
      to: "host@example.com", language: "it", hostName: "Nadia",
      propertyName: "Orange Blossom", guestName: "Mario", bookingRef: "CS-1", bookingId: "b1",
    });
    const { html, subject } = last();
    expect(html).toContain("Una prenotazione è stata annullata");
    expect(html).toContain("/manager/bookings/b1");
    expect(subject).toContain("Prenotazione annullata");
  });

  it("renders the review email in Italian with the rating", async () => {
    await sendHostReviewEmail({
      to: "host@example.com", language: "it", hostName: "Nadia",
      propertyName: "Orange Blossom", guestName: "Mario", rating: 5,
    });
    const { html, subject } = last();
    expect(html).toContain("Hai ricevuto una nuova recensione");
    expect(html).toContain("5 stelle");
    expect(subject).toContain("5★");
  });
});
