import { posthog } from "./posthog";

// ─── MARKETING EVENTS ───

export const analytics = {
  // Landing page
  ctaClick: (button: string, location: string) =>
    posthog.capture("cta_click", { button, location }),

  pricingToggle: (period: "monthly" | "annual") =>
    posthog.capture("pricing_toggle", { period }),

  featurePageView: (feature: string) =>
    posthog.capture("feature_page_view", { feature }),

  demoClick: (source: string) =>
    posthog.capture("demo_click", { source }),

  languageSwitch: (from: string, to: string) =>
    posthog.capture("language_switch", { from, to }),

  // ─── SIGNUP FUNNEL ───

  signupStarted: (plan?: string) =>
    posthog.capture("signup_started", { plan }),

  signupCompleted: (plan?: string) =>
    posthog.capture("signup_completed", { plan }),

  setupStarted: () =>
    posthog.capture("setup_started"),

  setupCompleted: (method: "wizard" | "ai") =>
    posthog.capture("setup_completed", { method }),

  // ─── GUEST BOOKING FUNNEL ───

  bookingWidgetOpened: (propertyId: string) =>
    posthog.capture("booking_widget_opened", { property_id: propertyId }),

  bookingDatesSelected: (checkIn: string, checkOut: string, nights: number) =>
    posthog.capture("booking_dates_selected", { check_in: checkIn, check_out: checkOut, nights }),

  bookingRoomSelected: (roomName: string, price: number) =>
    posthog.capture("booking_room_selected", { room_name: roomName, price }),

  bookingExtrasAdded: (extras: string[], total: number) =>
    posthog.capture("booking_extras_added", { extras, extras_count: extras.length, total }),

  bookingGuestInfoCompleted: () =>
    posthog.capture("booking_guest_info_completed"),

  bookingReviewViewed: (total: number) =>
    posthog.capture("booking_review_viewed", { total }),

  bookingPaymentStarted: (total: number) =>
    posthog.capture("booking_payment_started", { total }),

  bookingPaymentCompleted: (total: number, bookingRef: string) =>
    posthog.capture("booking_payment_completed", { total, booking_ref: bookingRef }),

  bookingPaymentFailed: (error: string) =>
    posthog.capture("booking_payment_failed", { error }),

  bookingAbandoned: (step: string) =>
    posthog.capture("booking_abandoned", { step }),

  // ─── MANAGER EVENTS ───

  managerPageView: (page: string) =>
    posthog.capture("manager_page_view", { page }),

  bookingCreated: (channel: string) =>
    posthog.capture("booking_created", { channel }),

  bookingStatusChanged: (from: string, to: string) =>
    posthog.capture("booking_status_changed", { from, to }),

  roomAdded: () =>
    posthog.capture("room_added"),

  roomToggled: (active: boolean) =>
    posthog.capture("room_toggled", { active }),

  extraAdded: () =>
    posthog.capture("extra_added"),

  messageSent: (aiSuggestionUsed: boolean) =>
    posthog.capture("message_sent", { ai_suggestion_used: aiSuggestionUsed }),

  aiReplyGenerated: () =>
    posthog.capture("ai_reply_generated"),

  taskCreated: (priority: string) =>
    posthog.capture("task_created", { priority }),

  taskCompleted: () =>
    posthog.capture("task_completed"),

  csvExported: (type: string) =>
    posthog.capture("csv_exported", { type }),

  calendarViewed: (view: "week" | "month") =>
    posthog.capture("calendar_viewed", { view }),

  statsViewed: () =>
    posthog.capture("stats_viewed"),

  settingsUpdated: (section: string) =>
    posthog.capture("settings_updated", { section }),

  teamMemberInvited: () =>
    posthog.capture("team_member_invited"),

  searchUsed: (query: string) =>
    posthog.capture("search_used", { query_length: query.length }),

  // ─── SUBSCRIPTION ───

  subscriptionStarted: (plan: string, billing: string) =>
    posthog.capture("subscription_started", { plan, billing }),

  subscriptionCancelled: (plan: string) =>
    posthog.capture("subscription_cancelled", { plan }),

  // ─── ACTIVATION MILESTONES ───

  firstRoomCreated: () =>
    posthog.capture("first_room_created"),

  firstBookingReceived: (bookingRef: string) =>
    posthog.capture("first_booking_received", { booking_ref: bookingRef }),

  onboardingCompleted: () =>
    posthog.capture("onboarding_completed"),

  // ─── USER IDENTITY ───

  identify: (userId: string, properties?: Record<string, unknown>) =>
    posthog.identify(userId, properties),

  reset: () =>
    posthog.reset(),
};
