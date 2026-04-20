import { ImageResponse } from "next/og";

// iOS home-screen icon — Next.js auto-generates a 180x180 PNG from this component.
// Matches /icons/icon-192.svg and /icons/icon-512.svg so the Bedly B is consistent
// across browser tab, PWA install on Android, and PWA install on iOS.

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#ED2F2E",
          borderRadius: 40,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, -apple-system, sans-serif",
          color: "white",
          fontSize: 130,
          fontWeight: 800,
          letterSpacing: -4,
          paddingBottom: 10,
        }}
      >
        B
      </div>
    ),
    { ...size }
  );
}
