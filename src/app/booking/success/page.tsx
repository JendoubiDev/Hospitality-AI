"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, CalendarPlus, MessageCircle } from "lucide-react";
import Link from "next/link";

function SuccessContent() {
  const params = useSearchParams();
  const ref = params.get("ref") || "—";

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <CardContent className="pt-8 pb-6 text-center space-y-6">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center animate-[scale-in_0.4s_ease-out]">
              <CheckCircle2 size={32} className="text-white" />
            </div>
          </div>

          <div>
            <h1 className="text-2xl font-bold text-foreground">Payment Successful!</h1>
            <p className="text-muted-foreground mt-2">Your booking is confirmed</p>
          </div>

          <Badge variant="secondary" className="px-4 py-2 text-lg font-bold tracking-wider">
            {ref}
          </Badge>

          <p className="text-sm text-muted-foreground">
            You'll receive a confirmation email shortly with all the details of your stay.
          </p>

          <div className="space-y-3 pt-2">
            <Button variant="outline" className="w-full" asChild>
              <a href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`Stay — ${ref}`)}`} target="_blank" rel="noopener noreferrer">
                <CalendarPlus size={16} /> Add to Calendar
              </a>
            </Button>
            <Button variant="outline" className="w-full" asChild>
              <a href={`https://wa.me/?text=${encodeURIComponent(`Hi! I just booked (${ref}). Looking forward to my stay!`)}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={16} /> Share on WhatsApp
              </a>
            </Button>
          </div>

          <p className="text-xs text-muted-foreground pt-4">
            Powered by Bedly
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function BookingSuccessPage() {
  return (
    <Suspense>
      <SuccessContent />
    </Suspense>
  );
}
