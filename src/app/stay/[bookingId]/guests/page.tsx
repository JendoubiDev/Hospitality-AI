"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { GuestDashboard } from "@/components/stay/guests/GuestDashboard";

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
};

export default function GuestsDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const bookingId = params.bookingId as string;
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState(false);
  const [token, setToken] = useState("");

  async function load(tok: string) {
    const res = await fetch(
      `/api/stay/${bookingId}/guests?token=${encodeURIComponent(tok)}`,
    );
    if (!res.ok) {
      setError(true);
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
        <p className="text-sm text-muted-foreground">Link non valido o scaduto.</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <p className="text-sm text-muted-foreground">Caricamento…</p>
      </div>
    );
  }

  return (
    <GuestDashboard
      bookingId={bookingId}
      token={token}
      data={data}
      onRefresh={() => void load(token)}
      onBackToPortal={() =>
        router.push(`/stay/${bookingId}?token=${encodeURIComponent(token)}`)
      }
    />
  );
}
