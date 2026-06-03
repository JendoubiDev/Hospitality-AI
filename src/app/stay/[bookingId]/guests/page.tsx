"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { GuestDashboard } from "@/components/stay/guests/GuestDashboard";
import { t as translate, type Locale } from "@/lib/i18n/translations";

const VALID_LOCALES = ["en", "it", "de", "fr"] as const;
function isLocale(x: unknown): x is Locale {
  return typeof x === "string" && (VALID_LOCALES as readonly string[]).includes(x);
}

function resolveInitialLocale(bookingId: string): Locale {
  if (typeof window === "undefined") return "en";
  const param = new URLSearchParams(window.location.search).get("lang");
  if (isLocale(param)) return param;
  const stored = window.localStorage.getItem(`guide-locale-${bookingId}`);
  if (isLocale(stored)) return stored;
  const browser = (navigator.language || "en").toLowerCase().split("-")[0];
  return isLocale(browser) ? browser : "en";
}

type DashboardData = {
  booker: {
    id: string;
    name: string;
    state: string;
    editable: boolean;
    faceScore: number | null;
    livenessScore: number | null;
  } | null;
  companions: Array<{
    id: string;
    name: string;
    isMinor: boolean;
    state: string;
    link: string | null;
    linkExpiresAt: string | null;
    openedAt: string | null;
    completedAt: string | null;
    faceScore: number | null;
    livenessScore: number | null;
  }>;
  allComplete: boolean;
  propertyName: string | null;
};

export default function GuestsDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const bookingId = params.bookingId as string;
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState(false);
  const [token, setToken] = useState("");
  const [locale] = useState<Locale>(() =>
    typeof window === "undefined" ? "en" : resolveInitialLocale(bookingId),
  );
  const tt = useMemo(
    () => (key: Parameters<typeof translate>[0]) => translate(key, locale),
    [locale],
  );

  async function load(tok: string) {
    const res = await fetch(
      `/api/stay/${bookingId}/guests?token=${encodeURIComponent(tok)}`,
    );
    if (!res.ok) {
      // Only flip to a hard error on 401 (bad token). Transient errors like
      // 429 (rate limit) or 5xx leave the existing data on screen and let
      // the next poll recover.
      if (res.status === 401 || res.status === 404) setError(true);
      return;
    }
    setData((await res.json()) as DashboardData);
  }

  useEffect(() => {
    const tok = new URLSearchParams(window.location.search).get("token") ?? "";
    setToken(tok);
    void load(tok);
    const id = setInterval(() => void load(tok), 15_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <p className="text-sm text-muted-foreground">{translate("guide.notFound.body", locale)}</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <p className="text-sm text-muted-foreground">{translate("wizard.progressFinishing", locale)}</p>
      </div>
    );
  }

  return (
    <GuestDashboard
      bookingId={bookingId}
      token={token}
      data={data}
      tt={tt}
      onRefresh={() => void load(token)}
      onBackToPortal={() =>
        router.push(`/stay/${bookingId}?token=${encodeURIComponent(token)}`)
      }
    />
  );
}
