"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LogoFull } from "@/components/Logo";
import { Check, ArrowRight } from "lucide-react";
import Link from "next/link";

export default function ServiceSuccessPage() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <CardContent className="pt-8 pb-6 text-center space-y-6">
          <div className="flex justify-center">
            <div className="h-16 w-16 rounded-full bg-success flex items-center justify-center">
              <Check size={32} className="text-success-foreground" />
            </div>
          </div>

          <div>
            <h1 className="text-2xl font-bold text-foreground">Order confirmed!</h1>
            <p className="text-muted-foreground mt-2">
              Thank you for your order. We&apos;ll start working on your website right away.
            </p>
          </div>

          <div className="text-left rounded-xl bg-muted/50 p-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">What happens next</span>
            </div>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p><strong className="text-foreground">Day 1-2:</strong> We design your website mockup</p>
              <p><strong className="text-foreground">Day 3-5:</strong> We build and polish everything</p>
              <p><strong className="text-foreground">Day 6-7:</strong> You review + we launch</p>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            Check your email for the order confirmation and timeline details.
          </p>

          <Button asChild className="w-full">
            <Link href="/">
              Back to Bedly <ArrowRight size={16} />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
