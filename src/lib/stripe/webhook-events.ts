// Single source of truth for Stripe webhook event subscriptions.
// The Stripe Dashboard endpoint for /api/stripe/webhook must be subscribed
// to all MAIN_WEBHOOK_EVENTS; /api/stripe/connect/webhook to all CONNECT_WEBHOOK_EVENTS.
// Drift between handler cases and Dashboard subscriptions causes silent event loss
// (events fire, handler has a case, but Stripe never delivers them).

export const MAIN_WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "checkout.session.expired",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "charge.refunded",
  "charge.dispute.created",
  "charge.dispute.closed",
  "payment_intent.payment_failed",
  "invoice.payment_failed",
] as const;

export const CONNECT_WEBHOOK_EVENTS = [
  "account.updated",
  "account.application.authorized",
  "account.application.deauthorized",
  "capability.updated",
] as const;

export type MainWebhookEvent = (typeof MAIN_WEBHOOK_EVENTS)[number];
export type ConnectWebhookEvent = (typeof CONNECT_WEBHOOK_EVENTS)[number];
