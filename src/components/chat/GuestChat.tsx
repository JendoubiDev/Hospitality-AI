"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { MessageCircle, Send, X, User, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";

type Message = {
  id: string;
  sender: "guest" | "manager" | "ai";
  content: string;
  created_at: string;
};

export default function GuestChat({
  propertyId,
  bookingId,
  guestName,
}: {
  propertyId: string;
  bookingId?: string;
  guestName?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fetch messages
  useEffect(() => {
    if (!isOpen) return;
    const params = bookingId ? `bookingId=${bookingId}` : `propertyId=${propertyId}`;
    fetch(`/api/messages?${params}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setMessages(data);
      });
  }, [isOpen, propertyId, bookingId]);

  // Real-time subscription
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("guest-messages")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: bookingId
            ? `booking_id=eq.${bookingId}`
            : `property_id=eq.${propertyId}`,
        },
        (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
          if (!isOpen && newMsg.sender === "manager") {
            setUnread((u) => u + 1);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [propertyId, bookingId, isOpen]);

  // Auto scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    setSending(true);
    const text = input;
    setInput("");

    try {
      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          bookingId,
          sender: "guest",
          content: text,
          channel: "web",
        }),
      });
    } catch { /* ignore */ }
    setSending(false);
  };

  return (
    <>
      {/* Chat bubble button */}
      {!isOpen && (
        <button
          onClick={() => { setIsOpen(true); setUnread(0); }}
          className="fixed bottom-6 right-6 z-50 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:opacity-90 transition-opacity"
        >
          <MessageCircle size={24} />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground text-xs flex items-center justify-center font-bold">
              {unread}
            </span>
          )}
        </button>
      )}

      {/* Chat window */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-[360px] h-[500px] flex flex-col rounded-2xl shadow-2xl border border-border overflow-hidden bg-background">
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 bg-primary text-primary-foreground">
            <Building2 size={18} />
            <div className="flex-1">
              <div className="font-semibold text-sm">Chat with host</div>
              <div className="text-xs opacity-80">Usually replies within minutes</div>
            </div>
            <button onClick={() => setIsOpen(false)} className="opacity-80 hover:opacity-100">
              <X size={18} />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && (
              <div className="text-center py-8 space-y-2">
                <MessageCircle size={28} className="mx-auto text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Send a message to your host</p>
                <div className="flex flex-wrap gap-1.5 justify-center pt-2">
                  {["What time is check-in?", "Is parking available?", "Can I arrive early?"].map((q) => (
                    <Badge
                      key={q}
                      variant="secondary"
                      className="cursor-pointer hover:bg-muted text-xs"
                      onClick={() => { setInput(q); }}
                    >
                      {q}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id} className={cn("flex gap-2 max-w-[85%]", msg.sender === "guest" ? "ml-auto flex-row-reverse" : "mr-auto")}>
                <div className={cn(
                  "h-7 w-7 rounded-full flex items-center justify-center shrink-0",
                  msg.sender === "guest" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                )}>
                  {msg.sender === "guest" ? <User size={12} /> : <Building2 size={12} />}
                </div>
                <div>
                  <div className={cn(
                    "rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                    msg.sender === "guest"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card border border-border text-foreground"
                  )}>
                    {msg.content}
                  </div>
                  <div className={cn("text-[10px] mt-0.5 px-1 text-muted-foreground", msg.sender === "guest" ? "text-right" : "")}>
                    {new Date(msg.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-end">
                <Spinner className="h-4 w-4 text-muted-foreground" />
              </div>
            )}
          </div>

          {/* Input */}
          <div className="border-t border-border p-3">
            <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={guestName ? `Message as ${guestName.split(" ")[0]}...` : "Type a message..."}
                className="flex-1 text-sm"
              />
              <Button type="submit" size="icon" disabled={!input.trim() || sending}>
                <Send size={16} />
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
