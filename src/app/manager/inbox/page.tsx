"use client";

import { MOCK_MESSAGES } from "@/lib/mock-data";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { MessageCircle, Mail, Home, Globe } from "lucide-react";
import type { ReactNode } from "react";

const channelIcons: Record<string, ReactNode> = {
  whatsapp: <MessageCircle size={14} />,
  email: <Mail size={14} />,
  airbnb: <Home size={14} />,
  "booking.com": <Globe size={14} />,
};

export default function InboxPage() {
  const unreadCount = MOCK_MESSAGES.filter((m) => m.unread).length;

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Inbox</h2>
        <Badge>{unreadCount}</Badge>
      </div>

      <div className="space-y-2">
        {MOCK_MESSAGES.map((msg, index) => (
          <Card
            key={msg.id}
            className={msg.unread ? "border-primary/30 bg-primary/5" : ""}
          >
            <CardContent className="flex items-start gap-3 p-4">
              <div className="h-10 w-10 shrink-0 rounded-full bg-muted flex items-center justify-center text-sm font-bold text-muted-foreground">
                {msg.guest_name.split(" ").map((n) => n[0]).join("")}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm truncate ${msg.unread ? "font-bold text-foreground" : "font-medium text-card-foreground"}`}>
                    {msg.guest_name}
                  </span>
                  <span className="text-xs text-muted-foreground shrink-0">{msg.time}</span>
                </div>
                <p className={`text-sm truncate mt-0.5 ${msg.unread ? "text-foreground" : "text-muted-foreground"}`}>
                  {msg.preview}
                </p>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <Badge variant="secondary" className="text-xs py-0">
                    {channelIcons[msg.channel]} {msg.channel}
                  </Badge>
                </div>
              </div>
              {msg.unread && <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
