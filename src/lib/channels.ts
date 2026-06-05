export const OTA_CHANNELS = {
  direct:  { label: "Diretto",     varName: "--ota-direct" },
  airbnb:  { label: "Airbnb",      varName: "--ota-airbnb" },
  booking: { label: "Booking.com", varName: "--ota-booking" },
  expedia: { label: "Expedia",     varName: "--ota-expedia" },
  vrbo:    { label: "Vrbo",        varName: "--ota-vrbo" },
} as const;

export type ChannelKey = keyof typeof OTA_CHANNELS;

function normalize(raw: string): ChannelKey {
  const k = raw.toLowerCase().replace(/[^a-z]/g, "");
  if (k.includes("airbnb")) return "airbnb";
  if (k.includes("booking")) return "booking";
  if (k.includes("expedia")) return "expedia";
  if (k.includes("vrbo")) return "vrbo";
  return "direct";
}

export function channelMeta(raw: string | null | undefined): { key: ChannelKey; label: string; color: string } {
  const key = normalize(raw ?? "direct");
  return { key, label: OTA_CHANNELS[key].label, color: `hsl(var(${OTA_CHANNELS[key].varName}))` };
}
