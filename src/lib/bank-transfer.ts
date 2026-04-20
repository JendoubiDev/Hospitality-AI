/**
 * Bank transfer (IBAN) configuration + validation helpers.
 * See Notion: Bedly — Deposit & Balance Payments — Product Spec (bank transfer section).
 */

export interface BankTransferConfig {
  enabled: boolean;
  iban: string;
  account_holder: string;
  bank_name?: string | null;
  bic?: string | null;
  instructions?: string | null;
  /** Cancel the booking if no transfer arrives within this many days. Default 3. */
  deadline_days: number;
}

export const DEFAULT_BANK_TRANSFER: BankTransferConfig = {
  enabled: false,
  iban: "",
  account_holder: "",
  bank_name: null,
  bic: null,
  instructions: null,
  deadline_days: 3,
};

export function readBankTransfer(settings: Record<string, unknown> | null | undefined): BankTransferConfig {
  if (!settings) return DEFAULT_BANK_TRANSFER;
  const raw = settings.bank_transfer as Partial<BankTransferConfig> | undefined;
  if (!raw) return DEFAULT_BANK_TRANSFER;
  return {
    enabled: raw.enabled === true,
    iban: (raw.iban || "").replace(/\s+/g, "").toUpperCase(),
    account_holder: raw.account_holder || "",
    bank_name: raw.bank_name || null,
    bic: raw.bic ? raw.bic.replace(/\s+/g, "").toUpperCase() : null,
    instructions: raw.instructions || null,
    deadline_days: Number.isFinite(raw.deadline_days) ? (raw.deadline_days as number) : 3,
  };
}

/**
 * Basic IBAN validation: country code + check digits + BBAN. Not a full mod-97
 * check (we only verify shape — Stripe and the bank will validate for real).
 */
export function validateIban(iban: string): string | null {
  const cleaned = iban.replace(/\s+/g, "").toUpperCase();
  if (cleaned.length < 15 || cleaned.length > 34) return "IBAN must be 15-34 characters long";
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(cleaned)) return "IBAN format is invalid";
  return null;
}

export function validateBankTransfer(cfg: BankTransferConfig): string | null {
  if (!cfg.enabled) return null;
  if (!cfg.account_holder.trim()) return "Account holder name is required";
  const ibanError = validateIban(cfg.iban);
  if (ibanError) return ibanError;
  if (cfg.deadline_days < 1 || cfg.deadline_days > 30) return "Deadline must be between 1 and 30 days";
  return null;
}

/** Format IBAN in 4-character groups for display: IT60 X054 2811 1010 ... */
export function formatIban(iban: string): string {
  const cleaned = iban.replace(/\s+/g, "").toUpperCase();
  return cleaned.replace(/(.{4})/g, "$1 ").trim();
}
