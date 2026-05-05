"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { MessageCircle, Send, X, User, Building2, RotateCcw, Globe } from "lucide-react";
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
  const [locale, setLocale] = useState<Locale>("en");
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [showOriginal, setShowOriginal] = useState<Record<string, boolean>>({});
  const [showLangPicker, setShowLangPicker] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const localeStorageKey = `chat-locale-${bookingId || propertyId}`;

  // Load locale preference from storage / browser on mount.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem(localeStorageKey);
    setLocale(isLocale(stored) ? stored : detectBrowserLocale());
  }, [localeStorageKey]);

  const persistLocale = (next: Locale) => {
    setLocale(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(localeStorageKey, next);
    }
  };

  const fetchMessages = useCallback(() => {
    const idParam = bookingId ? `bookingId=${bookingId}` : `propertyId=${propertyId}`;
    fetch(`/api/messages?${idParam}&locale=${locale}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setMessages(data);
      })
      .catch(() => {});
  }, [bookingId, propertyId, locale]);

  // Fetch messages when the panel opens or the locale changes.
  useEffect(() => {
    if (!isOpen) return;
    fetchMessages();
  }, [isOpen, fetchMessages]);

  useRealtimeChannel(
    "guest-messages",
    (channel) => {
      channel.on(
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
            const filtered = prev.filter((m) => !(m._optimistic && m.content === newMsg.content && m.sender === newMsg.sender));
            if (filtered.some((m) => m.id === newMsg.id)) return prev;
            return [...filtered, newMsg];
          });
          if (!isOpen && newMsg.sender === "manager") {
            setUnread((u) => u + 1);
          }
          // If the incoming message isn't already in the viewer's locale,
          // refetch so the API can serve the translation cached by the GET path.
          if (newMsg.detected_lang && newMsg.detected_lang !== locale) {
            fetchMessages();
          }
        }
      );
    },
    [propertyId, bookingId, isOpen, locale]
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
          propertyId,
          bookingId,
          sender: "guest",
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
    <>
      {/* Chat bubble button */}
      {!isOpen && (
        <button
          onClick={() => { setIsOpen(true); setUnread(0); }}
          className="fixed bottom-6 right-6 z-50 flex flex-col items-center gap-1"
        >
          <div className="h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:opacity-90 transition-opacity relative">
            <MessageCircle size={24} />
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground text-xs flex items-center justify-center font-bold">
                {unread}
              </span>
            )}
          </div>
          <span className="text-xs font-semibold text-muted-foreground">Chat</span>
        </button>
      )}

      {/* Chat window */}
      {isOpen && (
        <div className="fixed bottom-6 right-4 z-50 w-[calc(100vw-2rem)] max-w-[360px] h-[calc(100vh-6rem)] max-h-[500px] flex flex-col rounded-2xl shadow-2xl border border-border overflow-hidden bg-background">
          {/* Header */}
          <div className="flex items-center gap-2 px-3 py-3 bg-primary text-primary-foreground">
            <Building2 size={18} />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-base truncate">Chat with host</div>
              <div className="text-xs opacity-80 truncate">Usually replies within minutes</div>
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowLangPicker((v) => !v)}
                className="flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full bg-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/30 transition-colors"
                title="Language"
              >
                <Globe size={12} />
                <span>{locale.toUpperCase()}</span>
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
            <button onClick={() => setIsOpen(false)} className="opacity-80 hover:opacity-100 shrink-0">
              <X size={18} />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && (
              <div className="text-center py-8 space-y-2">
                <MessageCircle size={28} className="mx-auto text-muted-foreground" />
                <p className="text-base text-muted-foreground">Send a message to your host</p>
                <div className="flex flex-wrap gap-1.5 justify-center pt-2">
                  {["What time is check-in?", "Is parking available?", "Can I arrive early?"].map((q) => (
                    <Badge
                      key={q}
                      variant="secondary"
                      className="cursor-pointer hover:bg-muted text-sm"
                      onClick={() => { setInput(q); }}
                    >
                      {q}
                    </Badge>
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
              <div key={msg.id} className={cn("flex gap-2 max-w-[85%]", msg.sender === "guest" ? "ml-auto flex-row-reverse" : "mr-auto")}>
                <div className={cn(
                  "h-7 w-7 rounded-full flex items-center justify-center shrink-0",
                  msg.sender === "guest" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                )}>
                  {msg.sender === "guest" ? <User size={12} /> : <Building2 size={12} />}
                </div>
                <div>
                  <div className={cn(
                    "rounded-2xl px-3.5 py-2.5 text-base leading-relaxed break-words",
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
                      {showOriginal[msg.id] ? "Show translation" : `From ${sourceLabel}`}
                    </button>
                  )}

                  <div className={cn("text-xs mt-0.5 px-1 text-muted-foreground flex items-center gap-1", msg.sender === "guest" ? "justify-end" : "")}>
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
