/**
 * Deposit + balance payment policy types and helpers.
 * See Notion: Bedly — Deposit & Balance Payments — Product Spec.
 */

import { formatMoney, normalizeCurrency } from "@/lib/currency";

export type PaymentPolicyType = "full" | "deposit_pct" | "deposit_fixed";

export interface PaymentPolicy {
  type: PaymentPolicyType;
  /** Percentage (0-100) when type=deposit_pct, euros when type=deposit_fixed, ignored when type=full */
  deposit_amount: number;
  /** How many days before check-in the balance is auto-charged. 0 = on check-in day. Ignored when type=full. */
  balance_due_days_before_checkin: number;
  /** Optional manager-written addendum shown to guests. */
  description?: string | null;
}

export const PRESETS: Record<string, PaymentPolicy> = {
  full: {
    type: "full",
    deposit_amount: 0,
    balance_due_days_before_checkin: 0,
  },
  "deposit-30pct-7d": {
    type: "deposit_pct",
    deposit_amount: 30,
    balance_due_days_before_checkin: 7,
  },
  "deposit-50pct-7d": {
    type: "deposit_pct",
    deposit_amount: 50,
    balance_due_days_before_checkin: 7,
  },
};

export const DEFAULT_POLICY: PaymentPolicy = PRESETS.full;

export function readPaymentPolicy(settings: Record<string, unknown> | null | undefined): PaymentPolicy {
  if (!settings) return DEFAULT_POLICY;
  const raw = settings.payment_policy as PaymentPolicy | undefined;
  if (raw && raw.type && Number.isFinite(raw.deposit_amount)) return raw;
  return DEFAULT_POLICY;
}

export function validatePaymentPolicy(policy: PaymentPolicy): string | null {
  if (!policy || !policy.type) return "Payment policy is required";
  if (!["full", "deposit_pct", "deposit_fixed"].includes(policy.type)) {
    return "Invalid payment policy type";
  }
  if (policy.type === "full") return null;

  if (!Number.isFinite(policy.deposit_amount) || policy.deposit_amount <= 0) {
    return "Deposit amount must be positive";
  }
  if (policy.type === "deposit_pct" && policy.deposit_amount > 100) {
    return "Deposit percentage cannot exceed 100";
  }
  if (
    !Number.isFinite(policy.balance_due_days_before_checkin) ||
    policy.balance_due_days_before_checkin < 0
  ) {
    return "Balance due days must be 0 or more";
  }
  return null;
}

export interface PaymentSplit {
  /** What we charge now via Stripe Checkout. */
  deposit_amount: number;
  /** What we charge later off-session via cron / manual. 0 if policy=full. */
  balance_amount: number;
  /** When the balance is due. NULL if policy=full. */
  balance_due_at: Date | null;
  /** True if this booking has a balance to charge later. */
  has_balance: boolean;
}

/**
 * Compute the deposit + balance split for a booking.
 *
 * - For policy=full: deposit_amount = total, balance_amount = 0
 * - For deposit_pct: deposit = round(total * pct/100), balance = total - deposit
 * - For deposit_fixed: deposit = min(fixed, total), balance = total - deposit
 *
 * If the deposit ends up >= total (misconfigured fixed amount, or rounding),
 * we collapse to a single full payment to avoid charging more than total.
 */
export function calculateSplit(
  policy: PaymentPolicy,
  total: number,
  checkInISO: string
): PaymentSplit {
  if (policy.type === "full" || total <= 0) {
    return {
      deposit_amount: total,
      balance_amount: 0,
      balance_due_at: null,
      has_balance: false,
    };
  }

  let deposit: number;
  if (policy.type === "deposit_pct") {
    deposit = Math.round((total * policy.deposit_amount) / 100);
  } else {
    deposit = Math.min(policy.deposit_amount, total);
  }

  const balance = total - deposit;
  if (balance <= 0) {
    return {
      deposit_amount: total,
      balance_amount: 0,
      balance_due_at: null,
      has_balance: false,
    };
  }

  // Compute the due date for the balance: check-in 15:00 local minus N days.
  const checkIn = new Date(checkInISO + "T15:00:00");
  const dueAt = new Date(
    checkIn.getTime() - policy.balance_due_days_before_checkin * 86400000
  );

  return {
    deposit_amount: deposit,
    balance_amount: balance,
    balance_due_at: dueAt,
    has_balance: true,
  };
}

/**
 * Human-readable summary for the manager / guest UI.
 * @param currency ISO currency code (default "EUR") — used only when
 *   type=deposit_fixed to format the fixed amount with the right symbol.
 */
export function describePolicy(policy: PaymentPolicy, currency: string = "EUR"): string {
  if (policy.type === "full") return "Full payment at booking";
  const amountStr =
    policy.type === "deposit_pct"
      ? `${policy.deposit_amount}%`
      : formatMoney(policy.deposit_amount, normalizeCurrency(currency));
  return `${amountStr} deposit at booking, balance ${policy.balance_due_days_before_checkin} days before check-in`;
}
