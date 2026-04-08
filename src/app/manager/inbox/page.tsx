"use client";

import { MOCK_MESSAGES } from "@/lib/mock-data";

const channelIcons: Record<string, string> = {
  whatsapp: "💬",
  email: "✉️",
  airbnb: "🏠",
  "booking.com": "🅱️",
};

export default function InboxPage() {
  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Inbox</h2>
        <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">
          {MOCK_MESSAGES.filter((m) => m.unread).length}
        </span>
      </div>

      <div className="space-y-2">
        {MOCK_MESSAGES.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-3 rounded-2xl border p-4 transition-colors ${
              msg.unread ? "border-primary/30 bg-primary/5" : "border-border bg-card"
            }`}
          >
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
              <div className="flex items-center gap-1 mt-1.5 text-xs text-muted-foreground">
                <span>{channelIcons[msg.channel]}</span>
                <span className="capitalize">{msg.channel}</span>
              </div>
            </div>
            {msg.unread && <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />}
          </div>
        ))}
      </div>
    </div>
  );
}
