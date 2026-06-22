export type TemplateKey =
  | "booking_confirmation"
  | "pre_arrival_t3"
  | "pre_arrival_t1"
  | "arrival_day"
  | "access_info_release"
  | "post_stay_review"
  | "manifest_reminder";

export type NotificationLang = "en" | "it" | "de" | "fr" | "pt";

export interface NotificationVariables {
  // Always available
  guestName: string;
  propertyName: string;
  bookingRef: string;
  checkIn: string;        // formatted date string e.g. "25 June 2026"
  checkOut: string;
  nights: number;
  // Conditional
  accessCode?: string;
  accessInstructions?: string;
  manifestLink?: string;  // /stay/[token] or /guest-doc/[token]
  reviewLink?: string;    // /review/[token]
  guideLink?: string;     // /guide/[bookingId]
  portalLink?: string;    // /stay/[token] — guest portal
  hostName?: string;
  roomName?: string;
  accessPhotos?: string[];  // check-in instruction photos (used in access_info_release only)
}

export interface RenderedNotification {
  subject: string;
  html: string;
  text: string;           // plain-text fallback
}

export interface RawTemplate {
  subject: string;
  body: string;
}
