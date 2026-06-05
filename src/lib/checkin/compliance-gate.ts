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
}

/**
 * Providers a property is required to submit to, derived from its credentials.
 *
 * Only Alloggiati Web is an automated channel. Regional ROS 1000 reporting is
 * SPID-gated (human-only) and handled via the assisted export download — it
 * never gates the access-code release.
 */
export function requiredProviders(p: ProviderCreds): Provider[] {
  const out: Provider[] = [];
  if (p.alloggiati_ws_user && p.alloggiati_ws_password && p.alloggiati_ws_key) out.push("alloggiati_web");
  return out;
}
