import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderNotification } from "../render";

const BASE_VARS = {
  guestName: "Test Guest",
  propertyName: "Test Property",
  bookingRef: "BED-0001",
  checkIn: "10 June 2026",
  checkOut: "12 June 2026",
  nights: 2,
  accessCode: "1234",
  accessInstructions: "Use the keypad at the main entrance.",
  portalLink: "https://bedly.io/stay/test-token",
};

describe("renderNotification — access_info_release photo injection", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("injects <img> tags for each photo URL when accessPhotos is non-empty", () => {
    const { html } = renderNotification("access_info_release", "en", {
      ...BASE_VARS,
      accessPhotos: [
        "https://pub/checkin/a.jpg",
        "https://pub/checkin/b.jpg",
      ],
    });

    expect(html).toContain('<img src="https://pub/checkin/a.jpg"');
    expect(html).toContain('<img src="https://pub/checkin/b.jpg"');
    // Portal link still present (template renders normally)
    expect(html).toContain("https://bedly.io/stay/test-token");
    // Access instructions text present
    expect(html).toContain("Use the keypad at the main entrance.");
  });

  it("does NOT inject any <img checkin> tag when accessPhotos is empty", () => {
    const { html } = renderNotification("access_info_release", "en", {
      ...BASE_VARS,
      accessPhotos: [],
    });

    // No injected checkin img at all
    expect(html).not.toContain('<img src="https://pub/checkin/');
    // But template still renders normally
    expect(html).toContain("Use the keypad at the main entrance.");
  });

  it("does NOT call console.error when photos are injected (anchor matched)", () => {
    renderNotification("access_info_release", "en", {
      ...BASE_VARS,
      accessPhotos: ["https://pub/checkin/a.jpg"],
    });

    expect(console.error).not.toHaveBeenCalled();
  });

  it("does NOT inject photos into a different template (booking_confirmation)", () => {
    const { html } = renderNotification("booking_confirmation", "en", {
      ...BASE_VARS,
      accessPhotos: [
        "https://pub/checkin/a.jpg",
        "https://pub/checkin/b.jpg",
      ],
    });

    // Photos should not appear in a non-access_info_release template
    expect(html).not.toContain('<img src="https://pub/checkin/a.jpg"');
    expect(html).not.toContain('<img src="https://pub/checkin/b.jpg"');
  });
});
