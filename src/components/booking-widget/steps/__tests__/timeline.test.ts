import { describe, expect, it } from "vitest";

import {
  buildTimeline,
  buildWhatsAppShareText,
  type TimelineLocale,
} from "../timeline";

const ALL_LOCALES: TimelineLocale[] = ["en", "it", "de", "fr"];

describe("buildTimeline", () => {
  it("always returns exactly 5 steps", () => {
    for (const locale of ALL_LOCALES) {
      for (const checkinType of ["self", "concierge"] as const) {
        const t = buildTimeline({
          checkinType,
          checkInTime: "15:00",
          checkOutTime: "11:00",
          locale,
        });
        expect(t).toHaveLength(5);
        for (const step of t) {
          expect(step.label).toBeTruthy();
          expect(step.detail).toBeTruthy();
        }
      }
    }
  });

  it("self-check-in path substitutes checkInTime into the day-of detail", () => {
    const t = buildTimeline({
      checkinType: "self",
      checkInTime: "16:30",
      checkOutTime: "10:00",
      locale: "it",
    });
    const checkinDay = t[3];
    // Italian self check-in copy is "Check-in autonomo dalle {time}"
    expect(checkinDay.detail).toContain("16:30");
    expect(checkinDay.detail.toLowerCase()).toContain("autonomo");
  });

  it("concierge path drops the time substitution and uses in-person welcome copy", () => {
    const t = buildTimeline({
      checkinType: "concierge",
      checkInTime: "15:00",
      checkOutTime: "11:00",
      locale: "de",
    });
    const checkinDay = t[3];
    // German concierge copy mentions Gastgeber/Personal — not a time.
    expect(checkinDay.detail).not.toContain("15:00");
    expect(checkinDay.detail.toLowerCase()).toMatch(/gastgeber|personal/);
  });

  it("substitutes checkOutTime in the final step for every locale", () => {
    for (const locale of ALL_LOCALES) {
      const t = buildTimeline({
        checkinType: "self",
        checkInTime: "15:00",
        checkOutTime: "12:00",
        locale,
      });
      expect(t[4].detail).toContain("12:00");
    }
  });

  it("never mentions smart lock or WhatsApp in any locale or check-in type", () => {
    // The whole point of fix/post-booking-adaptive: these integrations are
    // scope-cut pre-launch (CLAUDE.md). Promising them in the timeline is
    // a lie to guests, so this test guards against any regression.
    for (const locale of ALL_LOCALES) {
      for (const checkinType of ["self", "concierge"] as const) {
        const t = buildTimeline({
          checkinType,
          checkInTime: "15:00",
          checkOutTime: "11:00",
          locale,
        });
        const allText = t.map((s) => `${s.label} ${s.detail}`).join(" ").toLowerCase();
        expect(allText, `[${locale}/${checkinType}] mentions smart lock`).not.toContain("smart lock");
        expect(allText, `[${locale}/${checkinType}] mentions smartlock`).not.toContain("smartlock");
        expect(allText, `[${locale}/${checkinType}] mentions whatsapp`).not.toContain("whatsapp");
      }
    }
  });

  it("renders distinct Italian and English output (sanity check translations applied)", () => {
    const it = buildTimeline({ checkinType: "self", checkInTime: "15:00", checkOutTime: "11:00", locale: "it" });
    const en = buildTimeline({ checkinType: "self", checkInTime: "15:00", checkOutTime: "11:00", locale: "en" });
    expect(it[0].label).not.toBe(en[0].label);
    expect(it[2].detail).not.toBe(en[2].detail);
  });

  it("self vs concierge differ on the pre-check-in and day-of steps", () => {
    const args = { checkInTime: "15:00", checkOutTime: "11:00", locale: "en" as const };
    const self = buildTimeline({ ...args, checkinType: "self" });
    const concierge = buildTimeline({ ...args, checkinType: "concierge" });
    expect(self[2].detail).not.toBe(concierge[2].detail);
    expect(self[3].detail).not.toBe(concierge[3].detail);
  });
});

describe("buildWhatsAppShareText", () => {
  it("renders share text in the guest's language", () => {
    const out = buildWhatsAppShareText({
      roomName: "Camera Rossa",
      bookingId: "CG-123",
      checkInFormatted: "10 May",
      checkOutFormatted: "14 May",
      locale: "it",
    });
    expect(out).toContain("Ciao");
    expect(out).toContain("Camera Rossa");
    expect(out).toContain("CG-123");
  });

  it("falls back to English for the en locale", () => {
    const out = buildWhatsAppShareText({
      roomName: "Red Room",
      bookingId: "CG-123",
      checkInFormatted: "10 May",
      checkOutFormatted: "14 May",
      locale: "en",
    });
    expect(out).toContain("Hi!");
    expect(out).toContain("Red Room");
  });

  it("renders all 4 locales without throwing", () => {
    for (const locale of ALL_LOCALES) {
      const out = buildWhatsAppShareText({
        roomName: "Room",
        bookingId: "X",
        checkInFormatted: "a",
        checkOutFormatted: "b",
        locale,
      });
      expect(out).toBeTruthy();
      expect(out.length).toBeGreaterThan(0);
    }
  });
});
