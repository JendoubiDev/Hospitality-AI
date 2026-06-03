"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2 } from "lucide-react";
import type { t as translate } from "@/lib/i18n/translations";
import { BookerCard } from "./BookerCard";
import { CompanionCard } from "./CompanionCard";
import { MinorCard } from "./MinorCard";

type Tt = (key: Parameters<typeof translate>[0]) => string;

type DashboardGuest = {
  id: string;
  name: string;
  state: string;
  link: string | null;
  linkExpiresAt: string | null;
  openedAt: string | null;
  completedAt: string | null;
  faceScore: number | null;
  livenessScore: number | null;
};

type BookerGuest = {
  id: string;
  name: string;
  state: string;
  editable: boolean;
  faceScore: number | null;
  livenessScore: number | null;
};

interface Props {
  bookingId: string;
  token: string;
  data: {
    booker: BookerGuest | null;
    companions: Array<DashboardGuest & { isMinor: boolean }>;
    allComplete: boolean;
    propertyName: string | null;
  };
  tt: Tt;
  onRefresh: () => void;
  onBackToPortal: () => void;
}

const TERMINAL = new Set(["self_done", "manual_done", "minor_done"]);

export function GuestDashboard({
  bookingId,
  token,
  data,
  tt,
  onRefresh,
  onBackToPortal,
}: Props) {
  const total = (data.booker ? 1 : 0) + data.companions.length;
  const doneCount =
    (data.booker && TERMINAL.has(data.booker.state) ? 1 : 0) +
    data.companions.filter((c) => TERMINAL.has(c.state)).length;
  const progress = total === 0 ? 0 : Math.round((doneCount / total) * 100);

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-2xl px-4 py-6 space-y-4">
        <Card>
          <CardContent className="space-y-2">
            <div className="flex justify-between items-center">
              <strong className="text-sm">
                {tt("guests.dashboard.progress")
                  .replace("{n}", String(doneCount))
                  .replace("{total}", String(total))}
              </strong>
              <span className="text-xs text-muted-foreground">
                {bookingId.slice(0, 8).toUpperCase()}
              </span>
            </div>
            <Progress value={progress} />
          </CardContent>
        </Card>

        {data.allComplete && (
          <Alert variant="success">
            <CheckCircle2 size={16} />
            <AlertDescription>
              {tt("guests.dashboard.allCompleteHint")}
            </AlertDescription>
          </Alert>
        )}

        {data.booker && (
          <BookerCard
            bookingId={bookingId}
            token={token}
            guest={data.booker}
            tt={tt}
          />
        )}

        {data.companions.map((c) =>
          c.isMinor ? (
            <MinorCard
              key={c.id}
              bookingId={bookingId}
              token={token}
              guest={c}
              tt={tt}
              onAfterSubmit={onRefresh}
            />
          ) : (
            <CompanionCard
              key={c.id}
              bookingId={bookingId}
              token={token}
              guest={c}
              propertyName={data.propertyName}
              tt={tt}
              onAfterSubmit={onRefresh}
            />
          ),
        )}

        <div className="space-y-2">
          <Button variant="outline" className="w-full" onClick={onBackToPortal}>
            {tt("guests.dashboard.backToPortal")}
          </Button>
          <p className="text-xs text-muted-foreground text-center">
            {tt("guests.dashboard.footerHint")}
          </p>
        </div>
      </div>
    </div>
  );
}
