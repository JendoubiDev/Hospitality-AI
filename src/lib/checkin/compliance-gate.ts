export type Provider = "alloggiati_web" | "ros1000";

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
  ros1000_ws_user?: string | null;
  ros1000_ws_password?: string | null;
  ros1000_structure_code?: string | null;
}

/** Providers a property is required to submit to, derived from its credentials. */
export function requiredProviders(p: ProviderCreds): Provider[] {
  const out: Provider[] = [];
  if (p.alloggiati_ws_user && p.alloggiati_ws_password && p.alloggiati_ws_key) out.push("alloggiati_web");
  if (p.ros1000_ws_user && p.ros1000_ws_password && p.ros1000_structure_code) out.push("ros1000");
  return out;
}
