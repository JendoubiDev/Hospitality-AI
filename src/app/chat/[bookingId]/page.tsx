"use client";

import { useParams } from "next/navigation";
import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { LogoFull } from "@/components/Logo";
import {Send, User, Building2, MessageCircle, RotateCcw, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRealtimeChannel } from "@/lib/hooks/useRealtimeChannel";

type Message = {
  id: string;
  sender: "guest" | "manager" | "ai";
  content: string;
  created_at: string;
  _optimistic?: boolean;
  _failed?: boolean;
};

export default function ChatPage() {
  const params = useParams();
  const bookingId = params.bookingId as string;

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fetch messages
  const fetchMessages = useCallback(() => {
    setLoading(true);
    setFetchError(false);
    fetch(`/api/messages?bookingId=${bookingId}`)
      .then((r) => {
        if (!r.ok) throw new Error("Fetch failed");
        return r.json();
      })
      .then((data) => {
        if (Array.isArray(data)) setMessages(data);
      })
      .catch(() => setFetchError(true))
      .finally(() => setLoading(false));
  }, [bookingId]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Real-time subscription: new messages for this booking's thread.
  useRealtimeChannel(
    `chat-${bookingId}`,
    (channel) => {
      channel.on(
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
            const filtered = prev.filter((m) => !(m._optimistic && m.content === newMsg.content && m.sender === newMsg.sender));
            if (filtered.some((m) => m.id === newMsg.id)) return prev;
            return [...filtered, newMsg];
          });
        }
      );
    },
    [bookingId]
  );

  // Auto scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async (text: string, optimisticId?: string) => {
    const tempId = optimisticId || `temp-${Date.now()}`;

    if (!optimisticId) {
      const optimisticMsg: Message = {
        id: tempId,
        sender: "guest",
        content: text,
        created_at: new Date().toISOString(),
        _optimistic: true,
      };
      setMessages((prev) => [...prev, optimisticMsg]);
    }

    setSending(true);
    try {
      // The server resolves the real property_id from the bookingId — we
      // only need to send the booking and the content. Past versions sent
      // a placeholder UUID here that the server happened to overwrite.
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          content: text,
          channel: "web",
        }),
      });
      if (!res.ok) throw new Error("Send failed");
      setMessages((prev) => prev.map((m) => m.id === tempId ? { ...m, _optimistic: false } : m));
    } catch {
      setMessages((prev) => prev.map((m) => m.id === tempId ? { ...m, _failed: true, _optimistic: false } : m));
    }
    setSending(false);
  };

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    const text = input;
    setInput("");
    await sendMessage(text);
  };

  const handleRetry = (msg: Message) => {
    setMessages((prev) => prev.map((m) => m.id === msg.id ? { ...m, _failed: false, _optimistic: true } : m));
    sendMessage(msg.content, msg.id);
  };

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-primary text-primary-foreground">
        <div className="mx-auto max-w-xl flex items-center gap-3 px-4 py-3">
          <LogoFull />
          <div className="flex-1">
            <div className="font-semibold text-base">Your Host</div>
            <div className="text-sm opacity-80">Chat with your host</div>
          </div>
          <Badge variant="secondary" className="text-sm bg-primary-foreground/20 text-primary-foreground border-0">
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

          {fetchError && !loading && (
            <div className="text-center py-12 space-y-3">
              <AlertCircle size={32} className="mx-auto text-destructive" />
              <p className="text-base text-muted-foreground">Failed to load messages</p>
              <Button variant="outline" size="sm" onClick={fetchMessages}>
                <RotateCcw size={14} className="mr-1.5" />
                Retry
              </Button>
            </div>
          )}

          {!loading && !fetchError && messages.length === 0 && (
            <div className="text-center py-12 space-y-3">
              <MessageCircle size={32} className="mx-auto text-muted-foreground" />
              <p className="text-base text-muted-foreground">No messages yet. Say hello to your host!</p>
              <div className="flex flex-wrap gap-2 justify-center pt-2">
                {[
                  "What time is check-in?",
                  "How do I get there?",
                  "Is breakfast included?",
                  "Can I check in early?",
                ].map((q) => (
                  <Button key={q} variant="outline" size="sm" className="text-sm" onClick={() => setInput(q)}>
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
                  "rounded-2xl px-4 py-3 text-base leading-relaxed break-words",
                  msg.sender === "guest"
                    ? "bg-primary text-primary-foreground"
                    : "bg-card border border-border text-foreground",
                  msg._optimistic && "opacity-60",
                  msg._failed && "opacity-80"
                )}>
                  {msg.content}
                </div>
                <div className={cn("text-xs mt-1 px-1 text-muted-foreground flex items-center gap-1", msg.sender === "guest" ? "justify-end" : "")}>
                  {msg._failed ? (
                    <>
                      <Badge variant="destructive" className="text-sm px-1.5 py-0 h-4">Failed</Badge>
                      <button onClick={() => handleRetry(msg)} className="text-destructive hover:text-destructive/80 flex items-center gap-0.5">
                        <RotateCcw size={10} />
                        <span className="text-xs">Retry</span>
                      </button>
                    </>
                  ) : (
                    <span>{new Date(msg.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
                  )}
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
