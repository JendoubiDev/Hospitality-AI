"use client";

import { useParams } from "next/navigation";
import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { LogoFull } from "@/components/Logo";
import { Send, User, Building2, MessageCircle, RotateCcw, AlertCircle, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRealtimeChannel } from "@/lib/hooks/useRealtimeChannel";

type Message = {
  id: string;
  sender: "guest" | "manager" | "ai";
  content: string;
  created_at: string;
  detected_lang?: string | null;
  original_content?: string | null;
  is_translated?: boolean;
  _optimistic?: boolean;
  _failed?: boolean;
};

const SUPPORTED_LOCALES = ["en", "it", "de", "fr"] as const;
type Locale = (typeof SUPPORTED_LOCALES)[number];

const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  it: "Italiano",
  de: "Deutsch",
  fr: "Français",
};

function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (SUPPORTED_LOCALES as readonly string[]).includes(v);
}

function detectBrowserLocale(): Locale {
  if (typeof navigator === "undefined") return "en";
  const lang = (navigator.language || "en").toLowerCase().split("-")[0];
  return isLocale(lang) ? lang : "en";
}

export default function ChatPage() {
  const params = useParams();
  const bookingId = params.bookingId as string;

  const [locale, setLocale] = useState<Locale>("en");
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [showOriginal, setShowOriginal] = useState<Record<string, boolean>>({});
  const [showLangPicker, setShowLangPicker] = useState(false);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Initialise locale from localStorage (per-booking) or browser language.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem(`chat-locale-${bookingId}`);
    setLocale(isLocale(stored) ? stored : detectBrowserLocale());
  }, [bookingId]);

  const persistLocale = (next: Locale) => {
    setLocale(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(`chat-locale-${bookingId}`, next);
    }
  };

  // Fetch messages
  const fetchMessages = useCallback(() => {
    setLoading(true);
    setFetchError(false);
    fetch(`/api/messages?bookingId=${bookingId}&locale=${locale}`)
      .then((r) => {
        if (!r.ok) throw new Error("Fetch failed");
        return r.json();
      })
      .then((data) => {
        if (Array.isArray(data)) setMessages(data);
      })
      .catch(() => setFetchError(true))
      .finally(() => setLoading(false));
  }, [bookingId, locale]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Real-time subscription. The raw payload from Supabase carries the
  // original-language content. If the new message's detected_lang differs
  // from the viewer's locale, refetch the thread so the API can resolve and
  // cache the translation instead of leaving the user staring at a foreign
  // string.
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
          if (newMsg.detected_lang && newMsg.detected_lang !== locale) {
            fetchMessages();
          }
        }
      );
    },
    [bookingId, locale]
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

  const toggleShowOriginal = (msgId: string) => {
    setShowOriginal((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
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
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowLangPicker((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/30 transition-colors"
              title="Language"
            >
              <Globe size={12} />
              <span>{LOCALE_LABELS[locale]}</span>
            </button>
            {showLangPicker && (
              <div className="absolute right-0 mt-2 w-40 rounded-xl bg-card text-foreground shadow-lg border border-border overflow-hidden z-50">
                {SUPPORTED_LOCALES.map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => { persistLocale(l); setShowLangPicker(false); }}
                    className={cn(
                      "w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors",
                      l === locale && "bg-muted font-semibold"
                    )}
                  >
                    {LOCALE_LABELS[l]}
                  </button>
                ))}
                <div className="border-t border-border px-3 py-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span>Auto-translate</span>
                  <button
                    type="button"
                    onClick={() => setAutoTranslate((v) => !v)}
                    className={cn(
                      "px-2 py-0.5 rounded-full text-xs font-semibold",
                      autoTranslate ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                    )}
                  >
                    {autoTranslate ? "ON" : "OFF"}
                  </button>
                </div>
              </div>
            )}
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

          {messages.map((msg) => {
            const wantsOriginal = !autoTranslate || showOriginal[msg.id];
            const displayContent = wantsOriginal && msg.original_content ? msg.original_content : msg.content;
            const sourceLabel = msg.detected_lang && isLocale(msg.detected_lang)
              ? LOCALE_LABELS[msg.detected_lang]
              : msg.detected_lang ?? null;

            return (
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
                  {displayContent}
                </div>

                {msg.is_translated && autoTranslate && sourceLabel && (
                  <button
                    type="button"
                    onClick={() => toggleShowOriginal(msg.id)}
                    className={cn(
                      "mt-1 flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors",
                      msg.sender === "guest" ? "ml-auto" : ""
                    )}
                  >
                    <Globe size={11} />
                    {showOriginal[msg.id] ? "Show translation" : `Translated from ${sourceLabel}`}
                  </button>
                )}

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
            );
          })}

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
