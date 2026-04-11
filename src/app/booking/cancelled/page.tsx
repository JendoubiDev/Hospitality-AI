"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { XCircle } from "lucide-react";
import Link from "next/link";

export default function BookingCancelledPage() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <CardContent className="pt-8 pb-6 text-center space-y-6">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
              <XCircle size={32} className="text-muted-foreground" />
            </div>
          </div>

          <div>
            <h1 className="text-2xl font-bold text-foreground">Payment Cancelled</h1>
            <p className="text-muted-foreground mt-2">
              Your payment was not completed. No charges were made.
            </p>
          </div>

          <p className="text-sm text-muted-foreground">
            Your room is still available. You can try again or choose a different payment method.
          </p>

          <Button className="w-full" asChild>
            <Link href="/">Try again</Link>
          </Button>

          <p className="text-xs text-muted-foreground pt-4">
            Powered by Bedly
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
