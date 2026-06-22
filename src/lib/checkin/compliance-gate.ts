export type Provider = "alloggiati_web";

export interface SubmitResult {
  ok: boolean;
  ref?: string;       // authority protocol number on success
  error?: string;     // human-readable failure reason
  needsManual?: boolean; // true when auto-submit cannot proceed (e.g. IT-born guests)
}

export interface ProviderCreds {
  alloggiati_ws_user?: string | null;
  alloggiati_ws_password?: string | null;
  alloggiati_ws_key?: string | null;
  /** 'auto' | 'manual' — migration 098. Manual mode disables all gating providers. */
  compliance_mode?: string | null;
}

/** True when all three Alloggiati Web credentials are set (precondition for auto mode). */
export function hasCompleteAlloggiatiCreds(p: ProviderCreds): boolean {
  return Boolean(p.alloggiati_ws_user && p.alloggiati_ws_password && p.alloggiati_ws_key);
}

/**
 * Providers a property is required to submit to, derived from its credentials and compliance_mode.
 *
 * Only Alloggiati Web is an automated channel. Regional ROS 1000 reporting is
 * SPID-gated (human-only) and handled via the assisted export download — it
 * never gates the access-code release.
 *
 * In manual mode (migration 098), no providers gate the access-code release.
 */
export function requiredProviders(p: ProviderCreds): Provider[] {
  // Host chose manual Questura registration — nothing gates the release.
  // Unknown/legacy values fall through to credentials-driven gating (safe default).
  if (p.compliance_mode === "manual") return [];
  const out: Provider[] = [];
  if (hasCompleteAlloggiatiCreds(p)) out.push("alloggiati_web");
  return out;
}
