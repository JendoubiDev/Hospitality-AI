"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";

interface Step5SuccessProps {
  bookingId: string;
  token: string;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
}

export function Step5Success({ bookingId, token, tt }: Step5SuccessProps) {
  const router = useRouter();

  // Auto-redirect to the Digital Guide after a short pause so the user sees
  // the success state before being whisked away.
  useEffect(() => {
    const target = `/stay/${bookingId}?token=${encodeURIComponent(token)}`;
    const handle = setTimeout(() => router.push(target), 2500);
    return () => clearTimeout(handle);
  }, [bookingId, token, router]);

  const openGuide = () => {
    router.push(`/stay/${bookingId}?token=${encodeURIComponent(token)}`);
  };

  return (
    <Card>
      <CardContent className="py-12 text-center space-y-5">
        <div className="inline-flex items-center justify-center h-16 w-16 rounded-full bg-success">
          <CheckCircle2 className="h-8 w-8 text-success-foreground" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold text-foreground">{tt("wizard.step5.title")}</h2>
          <p className="text-sm text-muted-foreground">{tt("wizard.step5.subtitle")}</p>
        </div>
        <p className="text-xs text-muted-foreground">{tt("wizard.step5.redirecting")}</p>
        <Button onClick={openGuide} className="w-full">
          {tt("wizard.step5.openGuide")}
        </Button>
      </CardContent>
    </Card>
  );
}
