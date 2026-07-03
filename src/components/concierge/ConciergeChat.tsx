"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Bot, Send, X, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

const SUGGESTIONS = [
  "What's the Wi-Fi password?",
  "What time is check-in?",
  "Any restaurant recommendations?",
  "How do I get to the property?",
];

export default function ConciergeChat({ bookingId, propertyName, token }: { bookingId?: string; propertyName?: string; token?: string }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;

    const userMsg: Message = { id: `u-${crypto.randomUUID()}`, role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          bookingId,
          token,
          conversationHistory: messages.slice(-10).map((m) => ({
            role: m.role === "user" ? "guest" : "concierge",
            text: m.text,
          })),
        }),
      });
      // D-6: the reply streams as plain text — append tokens as they arrive so
      // the guest sees the answer build up instead of a multi-second blank wait.
      const botId = `a-${crypto.randomUUID()}`;
      setMessages((prev) => [...prev, { id: botId, role: "assistant", text: "" }]);

      if (!res.body) {
        const data = await res.text();
        setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, text: data } : m)));
      } else {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          if (chunk) setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, text: m.text + chunk } : m)));
        }
        // Empty-reply fallback: if nothing streamed, show the friendly message.
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botId && !m.text.trim()
              ? { ...m, text: "I'm sorry, I couldn't process your request. Please contact your host." }
              : m,
          ),
        );
      }
    } catch {
      setMessages((prev) => [...prev, {
        id: `a-${crypto.randomUUID()}`,
        role: "assistant",
        text: "Sorry, I couldn't process your request. Please try again.",
      }]);
    }
    setLoading(false);
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-24 right-6 lg:bottom-8 z-50 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
      >
        <Bot size={24} />
      </button>
    );
  }

  return (
    <div className="fixed bottom-24 right-4 lg:bottom-8 lg:right-8 z-50 w-[calc(100%-2rem)] max-w-sm">
      <Card className="shadow-xl border-2 overflow-hidden flex flex-col" style={{ height: "min(500px, calc(100vh - 200px))" }}>
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-primary text-primary-foreground shrink-0">
          <Bot size={20} />
          <div className="flex-1">
            <div className="font-semibold text-sm">AI Concierge</div>
            <div className="text-xs opacity-80">{propertyName || "Ask me anything"}</div>
          </div>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-primary-foreground hover:bg-white/20" onClick={() => setOpen(false)}>
            <X size={16} />
          </Button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-muted/20">
          {messages.length === 0 && (
            <div className="space-y-3">
              <div className="flex gap-3">
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Bot size={14} className="text-primary" />
                </div>
                <div className="rounded-2xl rounded-tl-md bg-card text-foreground px-4 py-2.5 text-sm shadow-sm">
                  Hi! I&apos;m your AI concierge. How can I help you with your stay?
                </div>
              </div>

              {/* Quick suggestions */}
              <div className="flex flex-wrap gap-2 pl-11">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => sendMessage(s)}
                    className="text-xs px-3 py-1.5 rounded-full border border-border bg-background text-foreground hover:bg-muted transition-colors"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={cn("flex gap-3", msg.role === "user" ? "justify-end" : "")}>
              {msg.role === "assistant" && (
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Bot size={14} className="text-primary" />
                </div>
              )}
              <div className={cn(
                "rounded-2xl px-4 py-2.5 text-sm max-w-[80%] shadow-sm",
                msg.role === "user"
                  ? "bg-primary text-primary-foreground rounded-tr-md"
                  : "bg-card text-foreground rounded-tl-md"
              )}>
                {msg.text}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-3">
              <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Bot size={14} className="text-primary" />
              </div>
              <div className="rounded-2xl rounded-tl-md bg-card px-4 py-3 shadow-sm">
                <div className="flex gap-1">
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-border px-3 py-2.5 bg-card shrink-0">
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage(input)}
              placeholder="Ask anything..."
              className="flex-1 h-9 text-sm"
              disabled={loading}
            />
            <Button size="icon" className="h-9 w-9 shrink-0" onClick={() => sendMessage(input)} disabled={!input.trim() || loading}>
              <Send size={14} />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
