"use client";

import dynamic from "next/dynamic";

// P-H5: WelcomeTour is a 4-slide modal shown only to first-time users, yet it
// was statically bundled into every manager page load. This client wrapper
// lazy-loads it (ssr:false) so its JS only downloads when actually rendered.
// The layout is a server component and cannot use ssr:false directly, hence
// this thin client boundary.
const WelcomeTour = dynamic(() => import("./WelcomeTour"), { ssr: false });

export default function WelcomeTourLazy() {
  return <WelcomeTour />;
}
