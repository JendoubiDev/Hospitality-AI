/**
 * Pure helpers for the post-booking confirmation timeline.
 *
 * Lives outside ConfirmationStep.tsx so we can unit-test the timeline
 * without React Testing Library (the rest of the suite is pure-function /
 * Vitest only — see src/components/booking-widget/__tests__/BookingWidget.test.tsx).
 *
 * IMPORTANT: This module deliberately does NOT promise Smart-Lock or
 * WhatsApp delivery. Both integrations are scope-cut pre-launch
 * (see CLAUDE.md "Scope CUT pre-launch") — promising them in the
 * confirmation screen would be a lie to guests.
 */

export type TimelineLocale = "en" | "it" | "de" | "fr";
export type TimelineCheckinType = "self" | "concierge";

export interface TimelineItem {
  label: string;
  detail: string;
}

interface BuildTimelineArgs {
  checkinType: TimelineCheckinType;
  /** HH:MM (24h), as stored on properties.settings.checkInTime. */
  checkInTime: string;
  /** HH:MM (24h), as stored on properties.settings.checkOutTime. */
  checkOutTime: string;
  locale: TimelineLocale;
}

// Translations are inline (not pulled from src/lib/i18n/translations.ts)
// for the same reason the email template inlines them: keeps the booking
// widget bundle from importing the entire UI translation catalogue, and
// keeps this module's outputs trivially testable without mocking i18n.
const STR = {
  emailLabel: {
    en: "Confirmation email sent",
    it: "Email di conferma inviata",
    de: "Bestätigungsmail gesendet",
    fr: "E-mail de confirmation envoyé",
  },
  emailDetail: {
    en: "Check your inbox",
    it: "Controlla la tua casella di posta",
    de: "Schauen Sie in Ihr Postfach",
    fr: "Vérifiez votre boîte de réception",
  },
  guideLabel: {
    en: "3 days before",
    it: "3 giorni prima",
    de: "3 Tage vorher",
    fr: "3 jours avant",
  },
  guideDetail: {
    en: "Digital guide with Wi-Fi, house rules & local tips",
    it: "Guida digitale con Wi-Fi, regole della casa e consigli locali",
    de: "Digitaler Gästeführer mit WLAN, Hausregeln und lokalen Tipps",
    fr: "Guide digital avec Wi-Fi, règlement intérieur et bons plans",
  },
  // T-24h reminder. The detail string is intentionally generic — no
  // promise of how the access code arrives, because we don't ship
  // smart-lock or WhatsApp integration. The stay portal IS where the
  // code lands when the property is self-check-in (see migration 073).
  preCheckinLabel: {
    en: "1 day before",
    it: "1 giorno prima",
    de: "1 Tag vorher",
    fr: "1 jour avant",
  },
  preCheckinDetailSelf: {
    en: "Reminder + your access code will appear in your stay portal",
    it: "Promemoria + il codice d'accesso sarà nel portale del tuo soggiorno",
    de: "Erinnerung + Ihr Zugangscode erscheint im Aufenthalts-Portal",
    fr: "Rappel + votre code d'accès apparaîtra dans votre portail de séjour",
  },
  preCheckinDetailConcierge: {
    en: "Friendly reminder of your arrival",
    it: "Promemoria gentile per il tuo arrivo",
    de: "Freundliche Erinnerung an Ihre Anreise",
    fr: "Rappel amical de votre arrivée",
  },
  checkinDayLabel: {
    en: "Check-in day",
    it: "Giorno del check-in",
    de: "Anreisetag",
    fr: "Jour d'arrivée",
  },
  // Self check-in: literal time, no "Self check-in" prefix in non-EN
  // locales sounds odd — use the simpler "Check-in from {time}" form.
  checkinDayDetailSelf: {
    en: "Self check-in from {time}",
    it: "Check-in autonomo dalle {time}",
    de: "Self-Check-in ab {time}",
    fr: "Check-in autonome à partir de {time}",
  },
  checkinDayDetailConcierge: {
    en: "Your host or staff will welcome you at the property",
    it: "Il tuo host o lo staff ti accoglierà alla struttura",
    de: "Ihr Gastgeber oder Personal empfängt Sie in der Unterkunft",
    fr: "Votre hôte ou son équipe vous accueillera sur place",
  },
  checkoutLabel: {
    en: "Check-out",
    it: "Check-out",
    de: "Check-out",
    fr: "Départ",
  },
  checkoutDetail: {
    en: "Leave by {time}",
    it: "Partenza entro le {time}",
    de: "Abreise bis {time}",
    fr: "Départ avant {time}",
  },
} as const satisfies Record<string, Record<TimelineLocale, string>>;

function s(key: keyof typeof STR, locale: TimelineLocale): string {
  return STR[key][locale] ?? STR[key].en;
}

/**
 * Build the post-booking timeline that the guest sees on the confirmation
 * screen. Adaptive to:
 *   - checkinType: self → access-code-in-portal copy; concierge → in-person
 *     welcome copy (no access code mention at all).
 *   - locale: en/it/de/fr.
 *   - checkInTime / checkOutTime: substituted into the day-of copy so the
 *     guest sees the host's actual times, not a hardcoded "3:00 PM".
 */
export function buildTimeline(args: BuildTimelineArgs): TimelineItem[] {
  const { checkinType, checkInTime, checkOutTime, locale } = args;

  const preCheckinDetail =
    checkinType === "concierge"
      ? s("preCheckinDetailConcierge", locale)
      : s("preCheckinDetailSelf", locale);

  const checkinDayDetail =
    checkinType === "concierge"
      ? s("checkinDayDetailConcierge", locale)
      : s("checkinDayDetailSelf", locale).replace("{time}", checkInTime);

  return [
    { label: s("emailLabel", locale), detail: s("emailDetail", locale) },
    { label: s("guideLabel", locale), detail: s("guideDetail", locale) },
    { label: s("preCheckinLabel", locale), detail: preCheckinDetail },
    { label: s("checkinDayLabel", locale), detail: checkinDayDetail },
    {
      label: s("checkoutLabel", locale),
      detail: s("checkoutDetail", locale).replace("{time}", checkOutTime),
    },
  ];
}

/**
 * Localized WhatsApp share-text template. The button itself is a
 * guest-initiated share affordance (not a system-integration promise),
 * but the message should be in the guest's language.
 */
export function buildWhatsAppShareText(args: {
  roomName: string;
  bookingId: string;
  checkInFormatted: string;
  checkOutFormatted: string;
  locale: TimelineLocale;
}): string {
  const { roomName, bookingId, checkInFormatted, checkOutFormatted, locale } = args;
  switch (locale) {
    case "it":
      return `Ciao! Ho appena prenotato ${roomName} (${bookingId}) per ${checkInFormatted} - ${checkOutFormatted}. Non vedo l'ora di soggiornare!`;
    case "de":
      return `Hallo! Ich habe gerade ${roomName} (${bookingId}) für ${checkInFormatted} - ${checkOutFormatted} gebucht. Ich freue mich auf meinen Aufenthalt!`;
    case "fr":
      return `Bonjour ! Je viens de réserver ${roomName} (${bookingId}) pour ${checkInFormatted} - ${checkOutFormatted}. J'ai hâte d'y être !`;
    case "en":
    default:
      return `Hi! I just booked ${roomName} (${bookingId}) for ${checkInFormatted} - ${checkOutFormatted}. Looking forward to my stay!`;
  }
}
