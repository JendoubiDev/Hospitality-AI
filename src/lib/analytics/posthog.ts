/* eslint-disable @typescript-eslint/no-explicit-any */

let posthogInstance: any = null;

export async function initPostHog() {
  if (typeof window === "undefined") return null;
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return null;
  if (posthogInstance) return posthogInstance;

  const posthog = (await import("posthog-js")).default;

  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
    api_host: "https://eu.i.posthog.com",
    ui_host: "https://eu.posthog.com",
    person_profiles: "identified_only",
    capture_pageview: true,
    capture_pageleave: true,
    autocapture: true,
    session_recording: {
      maskAllInputs: true,
    },
    persistence: "localStorage+cookie",
    loaded: (ph: any) => {
      if (process.env.NODE_ENV === "development") {
        ph.debug();
      }
    },
  });

  posthogInstance = posthog;
  return posthog;
}

export function getPostHog(): any {
  return posthogInstance;
}

export function optOutPostHog() {
  if (posthogInstance) {
    posthogInstance.opt_out_capturing();
  }
}

// Backward compat — lazy proxy for code that imports posthog directly
export const posthog: any = new Proxy({}, {
  get(_target, prop) {
    if (!posthogInstance) return prop === "__loaded" ? false : () => {};
    return posthogInstance[prop as string];
  },
});
