"use client";

import { useState, useEffect } from "react";
import { analytics } from "@/lib/analytics/events";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  MessageCircle,
  Mail,
  Home,
  Globe,
  ArrowLeft,
  Send,
  Sparkles,
  Check,
  Edit3,
  Bot,
  Search,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { usePlan } from "@/lib/plans/context";
import type { ReactNode } from "react";

const channelIcons: Record<string, ReactNode> = {
  whatsapp: <MessageCircle size={12} />,
  email: <Mail size={12} />,
  airbnb: <Home size={12} />,
  "booking.com": <Globe size={12} />,
  web: <Globe size={12} />,
};

type Message = { id: string; role: string; text: string; time: string };
type Conversation = {
  id: string;
  booking_id?: string;
  guest_name: string;
  channel: string;
  preview: string;
  time: string;
  unread: boolean;
  unread_count: number;
  booking_ref?: string;
  messages: Message[];
};

type Filter = "all" | "unread";

// Templates are built dynamically with t() inside the component — see getTemplates()

export default function InboxPage() {
  const { t } = useI18n();
  const { has } = usePlan();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [sentMessages, setSentMessages] = useState<Record<string, Message[]>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [showTemplates, setShowTemplates] = useState(false);
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [translations, setTranslations] = useState<Record<string, { text: string; lang: string }>>({});
  const [translatingMsg, setTranslatingMsg] = useState<string | null>(null);
  const [translateOnSend, setTranslateOnSend] = useState(false);

  useEffect(() => {
    fetch("/api/conversations")
      .then((r) => r.json())
      .then((data) => setConversations(Array.isArray(data) ? data : []))
      .catch(() => toast.error(t("toast.loadFailed")))
      .finally(() => setLoading(false));
  }, []);

  const selected = conversations.find((c) => c.id === selectedId);
  const unreadCount = conversations.filter((m) => m.unread).length;

  const filteredConversations = conversations.filter((c) => {
    if (filter === "unread" && !c.unread) return false;
    if (searchQuery && !c.guest_name.toLowerCase().includes(searchQuery.toLowerCase()) && !c.preview.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const allMessages = selected
    ? [...selected.messages, ...(sentMessages[selected.id] || [])]
    : [];

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    const conv = conversations.find((c) => c.id === id);
    if (conv) {
      setAiSuggestion(null);
      setReplyText("");
      if (conv.unread) {
        setConversations((prev) => prev.map((c) => c.id === id ? { ...c, unread: false, unread_count: 0 } : c));
        fetch("/api/conversations", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ guest_id: id }),
        }).catch(() => {});
      }
    }
  };

  const generateAiReply = async () => {
    if (!selected) return;
    setLoadingAi(true);
    try {
      const lastGuestMsg = [...allMessages].reverse().find((m) => m.role === "guest");
      const res = await fetch("/api/ai-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestMessage: lastGuestMsg?.text || selected.preview,
          guestName: selected.guest_name,
          conversationHistory: allMessages,
        }),
      });
      const data = await res.json();
      if (data.suggestion) {
        setAiSuggestion(data.suggestion);
        analytics.aiReplyGenerated();
      } else {
        toast.error(t("toast.aiSuggestFailed"));
      }
    } catch {
      toast.error(t("toast.aiReplyFailed"));
    }
    setLoadingAi(false);
  };

  const translateMessage = async (msgId: string, text: string) => {
    if (translations[msgId]) return; // Already translated
    setTranslatingMsg(msgId);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, targetLanguage: "English" }),
      });
      const data = await res.json();
      if (data.translated) {
        setTranslations((prev) => ({ ...prev, [msgId]: { text: data.translated, lang: data.detectedLanguage } }));
      }
    } catch {
      // Silent fail
    }
    setTranslatingMsg(null);
  };

  const handleSend = async () => {
    if (!replyText.trim() || !selected) return;
    let text = replyText;

    // Translate before sending if toggle is on
    if (translateOnSend) {
      try {
        // Detect guest language from their last message
        const lastGuestMsg = [...allMessages].reverse().find((m) => m.role === "guest");
        const guestLang = lastGuestMsg
          ? (translations[lastGuestMsg.id]?.lang || "English")
          : "English";

        if (guestLang !== "English") {
          const res = await fetch("/api/translate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, targetLanguage: guestLang }),
          });
          const data = await res.json();
          if (data.translated) text = data.translated;
        }
      } catch {
        // Send original if translation fails
      }
    }

    setReplyText("");
    setAiSuggestion(null);
    const newMsg: Message = { id: `sent-${Date.now()}`, role: "manager", text, time: "Just now" };
    setSentMessages((prev) => ({
      ...prev,
      [selected.id]: [...(prev[selected.id] || []), newMsg],
    }));

    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guest_id: selected.id,
          booking_id: selected.booking_id,
          content: text,
          channel: selected.channel,
        }),
      });
      if (!res.ok) throw new Error("Send failed");
      analytics.messageSent(!!aiSuggestion);
    } catch {
      toast.error(t("toast.messageFailed"));
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 top-[73px] bottom-[73px] lg:bottom-0 lg:left-64 flex overflow-hidden">
        <div className="w-full lg:w-80 xl:w-96 shrink-0 border-r border-border flex flex-col bg-background p-4 space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-12 w-12 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-40" />
              </div>
            </div>
          ))}
        </div>
        <div className="hidden lg:flex flex-1 items-center justify-center bg-muted/10">
          <Skeleton className="h-8 w-48" />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 top-[73px] bottom-[73px] lg:bottom-0 lg:left-64 flex overflow-hidden">
      {/* Conversation list */}
      <div className={cn(
        "w-full lg:w-80 xl:w-96 shrink-0 border-r border-border flex flex-col bg-background overflow-hidden",
        selectedId ? "hidden lg:flex" : "flex"
      )}>
        <div className="p-4 space-y-2">
          <h2 className="text-lg font-semibold text-foreground px-1">{t("inbox.title")}</h2>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("inbox.search")}
              className="pl-9"
              aria-label="Search conversations"
            />
          </div>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
            <TabsList>
              <TabsTrigger value="all">{t("filter.all")}</TabsTrigger>
              <TabsTrigger value="unread">
                {t("inbox.unread")}{unreadCount > 0 ? ` (${unreadCount})` : ""}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <Separator />

        <div className="flex-1 overflow-y-auto">
          {filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center text-center py-12 gap-3 px-4">
              <MessageCircle size={40} className="text-muted-foreground" />
              {searchQuery ? (
                <p className="text-sm text-muted-foreground">{t("empty.noResultsFor")} &ldquo;{searchQuery}&rdquo;</p>
              ) : (
                <>
                  <h3 className="font-semibold text-foreground text-sm">{t("empty.inboxTitle")}</h3>
                  <p className="text-sm text-muted-foreground max-w-xs">{t("empty.inboxDesc")}</p>
                </>
              )}
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const initials = conv.guest_name.split(" ").map((n) => n[0]).join("");
              return (
                <div
                  key={conv.id}
                  onClick={() => handleSelectConversation(conv.id)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-4 cursor-pointer transition-colors border-b border-border/50",
                    selectedId === conv.id ? "bg-primary/5" : "hover:bg-muted/50",
                  )}
                >
                  <div className="h-12 w-12 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center shrink-0 text-sm font-bold text-foreground">
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn("text-base truncate", conv.unread ? "font-bold text-foreground" : "font-medium text-foreground")}>
                        {conv.guest_name}
                      </span>
                      <span className={cn("text-xs shrink-0", conv.unread ? "text-primary font-semibold" : "text-muted-foreground")}>
                        {conv.time}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className={cn("text-sm truncate", conv.unread ? "text-foreground" : "text-muted-foreground")}>
                        {conv.preview}
                      </p>
                      {conv.unread && conv.unread_count > 0 && (
                        <Badge variant="destructive" className="h-5 min-w-5 flex items-center justify-center text-xs px-1.5">
                          {conv.unread_count}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Conversation detail */}
      {selectedId && selected ? (
        <div className={cn(
          "flex-1 flex flex-col overflow-hidden bg-background",
          selectedId ? "flex" : "hidden lg:flex"
        )}>
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card">
            <Button variant="ghost" size="icon" className="lg:hidden shrink-0 h-8 w-8" onClick={() => setSelectedId(null)} aria-label={t("common.back")}>
              <ArrowLeft size={18} />
            </Button>
            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center text-xs font-bold text-foreground shrink-0">
              {selected.guest_name.split(" ").map((n) => n[0]).join("")}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-foreground text-base">{selected.guest_name}</div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">{channelIcons[selected.channel]} {selected.channel}</span>
                {selected.booking_ref && <span>· #{selected.booking_ref}</span>}
              </div>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/20">
            {allMessages.map((msg) => {
              const translation = translations[msg.id];
              const isGuest = msg.role === "guest";

              return (
              <div key={msg.id || msg.time} className={cn("flex gap-3 max-w-[80%]", isGuest ? "mr-auto" : "ml-auto flex-row-reverse")}>
                <div>
                  <div className={cn(
                    "rounded-2xl px-4 py-2.5 text-base leading-relaxed shadow-sm break-words",
                    isGuest
                      ? "bg-card text-foreground rounded-tl-md"
                      : "bg-primary text-primary-foreground rounded-tr-md"
                  )}>
                    {msg.text}
                  </div>

                  {/* Translation for guest messages */}
                  {isGuest && translation && (
                    <div className="mt-1.5 rounded-xl bg-primary/5 border border-primary/20 px-3 py-2" role="region" aria-label="Translation">
                      <div className="flex items-center gap-1.5 mb-1">
                        <Globe size={11} className="text-primary" />
                        <span className="text-xs font-medium text-primary">{translation.lang} &rarr; English</span>
                      </div>
                      <p className="text-sm text-foreground">{translation.text}</p>
                    </div>
                  )}

                  {/* Translate button for guest messages without translation */}
                  {isGuest && !translation && autoTranslate && (
                    <button
                      type="button"
                      onClick={() => translateMessage(msg.id, msg.text)}
                      disabled={translatingMsg === msg.id}
                      className="mt-1 flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                    >
                      <Globe size={11} />
                      {translatingMsg === msg.id ? t("inbox.translating") : t("inbox.translate")}
                    </button>
                  )}

                  <div className={cn("text-xs mt-1 px-1", isGuest ? "text-muted-foreground" : "text-muted-foreground text-right")}>
                    {!isGuest && <span className="text-primary mr-1">&check;&check;</span>}
                    {msg.time}
                  </div>
                </div>
              </div>
              );
            })}

            {/* AI suggestion */}
            {aiSuggestion && (
              <div className="ml-auto max-w-[80%]">
                <Card className="border-primary/20 bg-primary/5 shadow-sm">
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <Bot size={12} className="text-primary" />
                      <span className="text-xs font-semibold text-primary uppercase tracking-wider">AI Draft</span>
                    </div>
                    <p className="text-base text-foreground leading-relaxed break-words">{aiSuggestion}</p>
                    <div className="flex gap-2">
                      <Button size="sm" className="h-7 text-xs" onClick={() => { setReplyText(aiSuggestion); handleSend(); }}>
                        <Check size={12} /> Send
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => { setReplyText(aiSuggestion); setAiSuggestion(null); }}>
                        <Edit3 size={12} /> Edit
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>

          {/* Quick templates */}
          {showTemplates && (
            <div className="border-t border-border bg-muted/30 px-4 py-2 overflow-x-auto">
              <div className="flex gap-2">
                {[
                  { label: t("inbox.templateCheckIn"), text: t("inbox.templateCheckInText") },
                  { label: t("inbox.templateCheckOut"), text: t("inbox.templateCheckOutText") },
                  { label: t("inbox.templateWifi"), text: t("inbox.templateWifiText") },
                  { label: t("inbox.templateParking"), text: t("inbox.templateParkingText") },
                  { label: t("inbox.templateDirections"), text: t("inbox.templateDirectionsText") },
                  { label: t("inbox.templateThankYou"), text: t("inbox.templateThankYouText") },
                ].map((tmpl) => (
                  <button
                    key={tmpl.label}
                    onClick={() => { setReplyText(tmpl.text); setShowTemplates(false); }}
                    className="shrink-0 text-xs px-3 py-1.5 rounded-full border border-border bg-background text-foreground hover:bg-muted transition-colors whitespace-nowrap"
                  >
                    {tmpl.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Reply input */}
          <div className="border-t border-border bg-card px-4 py-3 space-y-2">
            {/* Translate toggle */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTranslateOnSend(!translateOnSend)}
                className={cn(
                  "flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition-colors",
                  translateOnSend
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground bg-muted/50"
                )}
              >
                <Globe size={12} />
                {translateOnSend ? t("inbox.autoTranslateOn") : t("inbox.autoTranslate")}
              </button>
              {translateOnSend && (
                <span className="text-xs text-muted-foreground">
                  Your reply will be translated to the guest&apos;s language
                </span>
              )}
            </div>
            <div className="flex gap-2 items-end">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setShowTemplates(!showTemplates)}
                className={cn("h-10 w-10 shrink-0", showTemplates && "text-primary")}
                title="Quick replies"
                aria-label="Quick replies"
              >
                <Zap size={18} />
              </Button>
              <Input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={t("inbox.typeMessage")}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                className="flex-1 h-10"
              />
              {has("ai_replies") && (
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={generateAiReply}
                  disabled={loadingAi}
                  className="h-10 w-10 shrink-0"
                  title="AI suggest"
                  aria-label="AI suggest"
                >
                  {loadingAi ? <Spinner className="h-4 w-4" /> : <Sparkles size={18} className="text-primary" />}
                </Button>
              )}
              <Button size="icon" onClick={handleSend} disabled={!replyText.trim()} className="h-10 w-10 shrink-0" aria-label="Send">
                <Send size={18} />
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="hidden lg:flex flex-1 items-center justify-center bg-muted/10 overflow-hidden">
          <div className="text-center space-y-2">
            <MessageCircle size={40} className="mx-auto text-muted-foreground/30" />
            <p className="text-muted-foreground text-base">{t("inbox.selectConversation")}</p>
          </div>
        </div>
      )}
    </div>
  );
}
