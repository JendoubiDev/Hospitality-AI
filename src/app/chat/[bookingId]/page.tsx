"use client";

import { useParams } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Key, Send, User, Building2, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";

type Message = {
  id: string;
  sender: "guest" | "manager" | "ai";
  content: string;
  created_at: string;
};

export default function ChatPage() {
  const params = useParams();
  const bookingId = params.bookingId as string;

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fetch messages
  useEffect(() => {
    fetch(`/api/messages?bookingId=${bookingId}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setMessages(data);
      })
      .finally(() => setLoading(false));
  }, [bookingId]);

  // Real-time subscription
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`chat-${bookingId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `booking_id=eq.${bookingId}`,
        },
        (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [bookingId]);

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
          propertyId: "00000000-0000-0000-0000-000000000001",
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
    <div className="min-h-screen bg-muted/30 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-primary text-primary-foreground">
        <div className="mx-auto max-w-xl flex items-center gap-3 px-4 py-3">
          <Key size={20} />
          <div className="flex-1">
            <div className="font-semibold text-sm">Casa Galati</div>
            <div className="text-xs opacity-80">Chat with your host</div>
          </div>
          <Badge variant="secondary" className="text-xs bg-primary-foreground/20 text-primary-foreground border-0">
            Online
          </Badge>
        </div>
      </header>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-xl px-4 py-6 space-y-4">
          {loading && (
            <div className="text-center py-8">
              <Spinner className="h-5 w-5 mx-auto" />
            </div>
          )}

          {!loading && messages.length === 0 && (
            <div className="text-center py-12 space-y-3">
              <MessageCircle size={32} className="mx-auto text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No messages yet. Say hello to your host!</p>
              <div className="flex flex-wrap gap-2 justify-center pt-2">
                {[
                  "What time is check-in?",
                  "How do I get there?",
                  "Is breakfast included?",
                  "Can I check in early?",
                ].map((q) => (
                  <Button key={q} variant="outline" size="sm" className="text-xs" onClick={() => setInput(q)}>
                    {q}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={cn("flex gap-3 max-w-[85%]", msg.sender === "guest" ? "ml-auto flex-row-reverse" : "mr-auto")}>
              <div className={cn(
                "h-8 w-8 rounded-full flex items-center justify-center shrink-0",
                msg.sender === "guest" ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"
              )}>
                {msg.sender === "guest" ? <User size={14} /> : <Building2 size={14} />}
              </div>
              <div>
                <div className={cn(
                  "rounded-2xl px-4 py-3 text-sm leading-relaxed",
                  msg.sender === "guest"
                    ? "bg-primary text-primary-foreground"
                    : "bg-card border border-border text-foreground"
                )}>
                  {msg.content}
                </div>
                <div className={cn("text-[10px] mt-1 px-1 text-muted-foreground", msg.sender === "guest" ? "text-right" : "")}>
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
      </div>

      {/* Input */}
      <div className="sticky bottom-0 border-t border-border bg-background">
        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="mx-auto max-w-xl px-4 py-3 flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a message..."
            className="flex-1"
          />
          <Button type="submit" size="icon" disabled={!input.trim() || sending}>
            <Send size={18} />
          </Button>
        </form>
      </div>
    </div>
  );
}
