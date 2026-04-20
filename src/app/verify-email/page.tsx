"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

function VerifyEmailContent() {
  const params = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorReason, setErrorReason] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      requestAnimationFrame(() => {
        setStatus("error");
        setErrorReason("missing_token");
      });
      return;
    }
    fetch(`/api/guests/verify-email?token=${encodeURIComponent(token)}`)
      .then(async (r) => {
        const data = await r.json();
        if (r.ok) requestAnimationFrame(() => setStatus("success"));
        else
          requestAnimationFrame(() => {
            setStatus("error");
            setErrorReason(data.error || "unknown");
          });
      })
      .catch(() =>
        requestAnimationFrame(() => {
          setStatus("error");
          setErrorReason("network");
        })
      );
  }, [token]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <CardContent className="pt-8 pb-6 text-center space-y-4">
          {status === "loading" && (
            <>
              <Loader2 size={36} className="text-muted-foreground mx-auto animate-spin" />
              <h1 className="text-xl font-bold text-foreground">Verifying your email…</h1>
            </>
          )}
          {status === "success" && (
            <>
              <div className="flex justify-center">
                <div className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center">
                  <CheckCircle2 size={32} className="text-white" />
                </div>
              </div>
              <h1 className="text-2xl font-bold text-foreground">Email verified</h1>
              <p className="text-muted-foreground">
                Your booking is now confirmed. The host has been notified and will be in touch before your arrival.
              </p>
              <Button asChild>
                <Link href="/">Back to home</Link>
              </Button>
            </>
          )}
          {status === "error" && (
            <>
              <XCircle size={48} className="text-destructive mx-auto" />
              <h1 className="text-xl font-bold text-foreground">
                {errorReason === "expired" ? "Link expired" : "We couldn't verify this link"}
              </h1>
              <p className="text-muted-foreground">
                {errorReason === "expired"
                  ? "This verification link has expired. Please contact the host to re-send one."
                  : "The link may have been used already or is invalid."}
              </p>
              <Button asChild variant="outline">
                <Link href="/">Back to home</Link>
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailContent />
    </Suspense>
  );
}
