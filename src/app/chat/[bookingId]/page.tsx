"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { LogoFull } from "@/components/Logo";
import { Send, User, Building2, MessageCircle, RotateCcw, AlertCircle, Globe, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRealtimeChannel } from "@/lib/hooks/useRealtimeChannel";
import { t as translate } from "@/lib/i18n/translations";

type Message = {
  id: string;
  sender: "guest" | "manager" | "ai";
  content: string;
  created_at: string;
  booking_id?: string | null;
  property_id?: string | null;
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
  // C-1: the guest read path (/api/messages GET) now requires a signed guide
  // token. It arrives via the ?token= query on the chat link (confirmation
  // screen + confirmation email). Without it the API returns 401.
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [locale, setLocale] = useState<Locale>("en");
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [showOriginal, setShowOriginal] = useState<Record<string, boolean>>({});

  const [messages, setMessages] = useState<Message[]>([]);
  const [canonicalBookingId, setCanonicalBookingId] = useState<string | null>(null);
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

  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

  // Fetch messages
  const fetchMessages = useCallback(() => {
    setLoading(true);
    setFetchError(false);
    const tokenParam = token ? `&token=${encodeURIComponent(token)}` : "";
    fetch(`/api/messages?bookingId=${bookingId}&locale=${locale}${tokenParam}`)
      .then((r) => {
        if (!r.ok) throw new Error("Fetch failed");
        return r.json();
      })
      .then((data) => {
        if (Array.isArray(data)) {
          setMessages(data);
          const resolved = data.find((m: Message) => m.booking_id)?.booking_id;
          if (resolved) setCanonicalBookingId(resolved);
        }
      })
      .catch(() => setFetchError(true))
      .finally(() => setLoading(false));
  }, [bookingId, locale, token]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Real-time subscription. Uses the canonical bookings.id resolved from
  // the GET response so the filter works even when the URL carried a
  // booking_ref. Until that resolves, the channel is set up but the filter
  // returns no rows — fine, it just means no realtime until first GET.
  // The raw payload from Supabase carries the original-language content; if
  // the new message's detected_lang differs from the viewer's locale, we
  // refetch so the API can populate the translation cache.
  useRealtimeChannel(
    `chat-${canonicalBookingId ?? bookingId}`,
    (channel) => {
      if (!canonicalBookingId) return;
      channel.on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `booking_id=eq.${canonicalBookingId}`,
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
    [canonicalBookingId, locale]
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
      <header className="sticky top-0 z-40 bg-card border-b border-border">
        <div className="mx-auto max-w-xl flex items-center gap-3 px-4 py-3">
          <LogoFull />
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-base text-foreground truncate">{tt("guestChat.host")}</div>
            <div className="text-sm text-muted-foreground truncate">{tt("guestChat.replyTime")}</div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 h-9">
                <Globe size={14} />
                <span>{LOCALE_LABELS[locale]}</span>
                <ChevronDown size={14} className="text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>{tt("guestChat.language")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={locale} onValueChange={(v) => persistLocale(v as Locale)}>
                {SUPPORTED_LOCALES.map((l) => (
                  <DropdownMenuRadioItem key={l} value={l}>
                    {LOCALE_LABELS[l]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <div className="px-2 py-1.5 flex items-center justify-between gap-2">
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{tt("guestChat.autoTranslate")}</span>
                  <span className="text-xs text-muted-foreground">{tt("guestChat.autoTranslateHint")}</span>
                </div>
                <Switch checked={autoTranslate} onCheckedChange={setAutoTranslate} />
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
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
              <p className="text-base text-muted-foreground">{tt("guestChat.fetchError")}</p>
              <Button variant="outline" size="sm" onClick={fetchMessages}>
                <RotateCcw size={14} className="mr-1.5" />
                {tt("guestChat.retry")}
              </Button>
            </div>
          )}

          {!loading && !fetchError && messages.length === 0 && (
            <div className="text-center py-12 space-y-3">
              <MessageCircle size={32} className="mx-auto text-muted-foreground" />
              <p className="text-base text-muted-foreground">{tt("guestChat.empty")}</p>
              <div className="flex flex-wrap gap-2 justify-center pt-2">
                {([
                  "guestChat.quick.checkin",
                  "guestChat.quick.directions",
                  "guestChat.quick.breakfast",
                  "guestChat.quick.early",
                ] as const).map((key) => {
                  const q = tt(key);
                  return (
                    <Button key={key} variant="outline" size="sm" className="text-sm" onClick={() => setInput(q)}>
                      {q}
                    </Button>
                  );
                })}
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
                      <Badge variant="destructive" className="text-sm px-1.5 py-0 h-4">{tt("guestChat.failed")}</Badge>
                      <button onClick={() => handleRetry(msg)} className="text-destructive hover:text-destructive/80 flex items-center gap-0.5">
                        <RotateCcw size={10} />
                        <span className="text-xs">{tt("guestChat.retry")}</span>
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
            placeholder={tt("guestChat.placeholder")}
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
