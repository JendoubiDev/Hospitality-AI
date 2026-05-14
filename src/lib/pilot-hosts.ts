/**
 * Registry of pilot hosts for per-host Slack alert routing.
 *
 * The Sentry webhook (`/api/sentry/webhook`) and other notification helpers
 * look up a pilot host by `owner_user_id` (preferred) or `property_id`
 * (fallback when only the property is known) and route the message to that
 * host's dedicated Slack channel via the env var named here.
 *
 * Routing key is `owner_user_id` because one host can manage multiple
 * properties (Andrea has 3) — keying on properties would duplicate the
 * mapping and risk going stale when a host adds a new property.
 *
 * When a 4th host joins:
 *   1. Add a row below
 *   2. Add the matching `SLACK_WEBHOOK_PILOT_<SLUG>` env var on Vercel
 *   3. Create the `#pilot-<slug>` Slack channel + incoming-webhook integration
 *
 * When a host graduates from pilot, leave the entry — the webhook silently
 * falls back to `SLACK_WEBHOOK_URL` if the env var is unset, so removing
 * just the Vercel var is enough to stop the per-host routing.
 */
export type PilotHost = {
  slug: string;
  ownerId: string;
  propertyIds: readonly string[];
  webhookEnvVar: string;
};

export const PILOT_HOSTS: readonly PilotHost[] = [
  {
    slug: "nadia",
    ownerId: "6e131c10-0875-40e9-b96b-2ab304eca026",
    propertyIds: ["63c35ccf-c5a4-47a5-bcb3-81117463bfdb"],
    webhookEnvVar: "SLACK_WEBHOOK_PILOT_NADIA",
  },
  {
    slug: "andrea",
    ownerId: "ec7d8d59-0038-475d-a74d-3b36d55c9f04",
    propertyIds: [
      "2a866654-0e56-4a6f-8ce4-8dd9ccee80f2", // 97.3 Silver & Gold
      "753ae47d-032e-480c-bc33-670a321f68f1", // 97.5 Industrial Style
      "f897ef08-ddb7-4672-8c81-f9266f33c20d", // 97.4 Appartamento al Colosseo
    ],
    webhookEnvVar: "SLACK_WEBHOOK_PILOT_ANDREA",
  },
  {
    slug: "oscar",
    ownerId: "42b85775-1bf7-476f-b210-0b8b08dc0814",
    propertyIds: ["d625bd10-8481-4c05-a1a7-529b97b1cd4d"],
    webhookEnvVar: "SLACK_WEBHOOK_PILOT_OSCAR",
  },
];

export function findPilotHost(args: {
  ownerId?: string | null;
  propertyId?: string | null;
}): PilotHost | null {
  const { ownerId, propertyId } = args;
  if (ownerId) {
    const byOwner = PILOT_HOSTS.find((h) => h.ownerId === ownerId);
    if (byOwner) return byOwner;
  }
  if (propertyId) {
    const byProperty = PILOT_HOSTS.find((h) =>
      h.propertyIds.includes(propertyId),
    );
    if (byProperty) return byProperty;
  }
  return null;
}
