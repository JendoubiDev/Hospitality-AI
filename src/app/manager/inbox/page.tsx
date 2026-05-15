"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { analytics } from "@/lib/analytics/events";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import {
  MessageCircle,
  Mail,
  Home,
  Globe,
  ArrowLeft,
  Send,
  Search,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { usePlan } from "@/lib/plans/context";
import { useRealtimeChannel } from "@/lib/hooks/useRealtimeChannel";
import type { ReactNode } from "react";

// AI reply suggestions removed (issue: no clear utility for managers in
// pilot). Quick reply templates removed in the same cleanup. The inbox
// reply surface is now plain Input + Send, with auto-translate handled
// in the conversation header.

const channelIcons: Record<string, ReactNode> = {
  whatsapp: <MessageCircle size={12} />,
  email: <Mail size={12} />,
  airbnb: <Home size={12} />,
  "booking.com": <Globe size={12} />,
  web: <Globe size={12} />,
};

const LOCALE_LABELS: Record<string, string> = {
  en: "English",
  it: "Italiano",
  de: "Deutsch",
  fr: "Français",
};

type Message = {
  id: string;
  role: string;
  text: string;
  time: string;
  detected_lang?: string;
  original_text?: string;
  is_translated?: boolean;
};
type Conversation = {
  id: string;
  guest_id?: string;
  property_id?: string;
  property_name?: string | null;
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

export default function InboxPage() {
  const { t, locale } = useI18n();
  const { has } = usePlan();
  const isMulti = has("multi_property");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sentMessages, setSentMessages] = useState<Record<string, Message[]>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [propertyFilter, setPropertyFilter] = useState<string>("all");
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [showOriginal, setShowOriginal] = useState<Record<string, boolean>>({});

  const fetchConversations = useCallback(() => {
    return fetch(`/api/conversations?locale=${locale}`)
      .then((r) => r.json())
      .then((data) => setConversations(Array.isArray(data) ? data : []))
      .catch(() => toast.error(t("toast.loadFailed")));
  }, [locale]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLoading(true);
    fetchConversations().finally(() => setLoading(false));
  }, [fetchConversations]);

  // Auto-select a conversation when arriving via push notification or deep
  // link (?booking=<id>). We match on booking_id so the URL is stable across
  // sessions even though conversation.id is generated server-side.
  const searchParams = useSearchParams();
  const bookingParam = searchParams?.get("booking") ?? null;
  useEffect(() => {
    if (!bookingParam || conversations.length === 0) return;
    const match = conversations.find((c) => c.booking_id === bookingParam);
    if (match) setSelectedId(match.id);
  }, [bookingParam, conversations]);

  // Realtime: refetch conversations whenever a new message lands on any
  // property this manager owns. On insert we re-run the GET so the API can
  // also resolve and cache any pending translation for the viewer's locale.
  //
  // Pre-fix the filter was `property_id=eq.${conversations[0]?.property_id}`,
  // which only listened to the FIRST property's broadcasts. After PR #159
  // turned the inbox into a multi-property aggregate (one host can have N
  // properties), any message landing on the other properties never triggered
  // the refetch — that's issue #193 (no realtime + auto-translate showing
  // no translated content because the message itself never arrived).
  // Same `in.(...)` pattern Ali used on NotificationBell in PR #202.
  const propertyIds = Array.from(
    new Set(conversations.map((c) => c.property_id).filter(Boolean) as string[])
  ).sort();
  const propertyIdsKey = propertyIds.join(",");
  useRealtimeChannel(
    "inbox-messages",
    (channel) => {
      if (propertyIds.length === 0) return;
      channel.on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `property_id=in.(${propertyIds.join(",")})`,
        },
        () => {
          fetchConversations();
        }
      );
    },
    [propertyIdsKey, fetchConversations]
  );

  const selected = conversations.find((c) => c.id === selectedId);
  const unreadCount = conversations.filter((m) => m.unread).length;

  // Unique properties present in the loaded conversations — drives the
  // multi-property filter pill.
  const propertyOptions = (() => {
    const map = new Map<string, string>();
    for (const c of conversations) {
      if (c.property_id && c.property_name) map.set(c.property_id, c.property_name);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  })();

  const filteredConversations = conversations.filter((c) => {
    if (filter === "unread" && !c.unread) return false;
    if (propertyFilter !== "all" && c.property_id !== propertyFilter) return false;
    if (searchQuery && !c.guest_name.toLowerCase().includes(searchQuery.toLowerCase()) && !c.preview.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  // Merge optimistic sent messages with the canonical thread, dropping any
  // optimistic copy whose content already appears in selected.messages from
  // the server (the realtime subscription refetches once the row lands).
  const allMessages = (() => {
    if (!selected) return [];
    const optimistic = (sentMessages[selected.id] || []).filter((opt) =>
      !selected.messages.some(
        (m) => m.role === "manager" && m.text === opt.text
      )
    );
    return [...selected.messages, ...optimistic];
  })();

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    const conv = conversations.find((c) => c.id === id);
    if (conv) {
      setReplyText("");
      if (conv.unread) {
        setConversations((prev) => prev.map((c) => c.id === id ? { ...c, unread: false, unread_count: 0 } : c));
        fetch("/api/conversations", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ guest_id: conv.guest_id ?? id }),
        }).catch(() => {});
      }
    }
  };

  const toggleShowOriginal = (msgId: string) => {
    setShowOriginal((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const handleSend = async () => {
    if (!replyText.trim() || !selected) return;
    const text = replyText;

    setReplyText("");
    const newMsg: Message = {
      id: `sent-${Date.now()}`,
      role: "manager",
      text,
      time: "Just now",
      detected_lang: locale,
      is_translated: false,
    };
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
      analytics.messageSent(false);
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
              aria-label={t("inbox.searchAria")}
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
          {isMulti && propertyOptions.length > 1 && (
            <Select value={propertyFilter} onValueChange={setPropertyFilter}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder={t("rooms.filterProperty")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("rooms.allProperties")}</SelectItem>
                {propertyOptions.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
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
                    {isMulti && conv.property_name && (
                      <div className="text-xs text-muted-foreground mt-0.5 truncate">{conv.property_name}</div>
                    )}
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 h-9 shrink-0">
                  <Globe size={14} className={autoTranslate ? "text-primary" : "text-muted-foreground"} />
                  <span className="text-xs">{autoTranslate ? t("inbox.autoTranslateOn") : t("inbox.autoTranslate")}</span>
                  <ChevronDown size={14} className="text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>{t("inbox.autoTranslate")}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="px-2 py-2 flex items-start justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">{t("inbox.autoTranslate")}</span>
                    <span className="text-xs text-muted-foreground">Show guest messages in your language ({LOCALE_LABELS[locale] ?? locale})</span>
                  </div>
                  <Switch checked={autoTranslate} onCheckedChange={setAutoTranslate} />
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/20">
            {allMessages.map((msg) => {
              const isGuest = msg.role === "guest";
              const wantsOriginal = !autoTranslate || showOriginal[msg.id];
              const displayText = wantsOriginal && msg.original_text ? msg.original_text : msg.text;
              const sourceLabel = msg.detected_lang
                ? LOCALE_LABELS[msg.detected_lang] ?? msg.detected_lang
                : null;

              return (
              <div key={msg.id || msg.time} className={cn("flex gap-3 max-w-[80%]", isGuest ? "mr-auto" : "ml-auto flex-row-reverse")}>
                <div>
                  <div className={cn(
                    "rounded-2xl px-4 py-2.5 text-base leading-relaxed shadow-sm break-words",
                    isGuest
                      ? "bg-card text-foreground rounded-tl-md"
                      : "bg-primary text-primary-foreground rounded-tr-md"
                  )}>
                    {displayText}
                  </div>

                  {/* Auto-translation indicator + show-original toggle */}
                  {msg.is_translated && autoTranslate && sourceLabel && (
                    <button
                      type="button"
                      onClick={() => toggleShowOriginal(msg.id)}
                      className={cn(
                        "mt-1 flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors",
                        isGuest ? "" : "ml-auto"
                      )}
                    >
                      <Globe size={11} />
                      {showOriginal[msg.id]
                        ? t("inbox.showTranslation")
                        : `${t("inbox.translatedFrom")} ${sourceLabel}`}
                    </button>
                  )}

                  <div className={cn("text-xs mt-1 px-1", isGuest ? "text-muted-foreground" : "text-muted-foreground text-right")}>
                    {msg.time}
                  </div>
                </div>
              </div>
              );
            })}

          </div>

          {/* Reply input */}
          <div className="border-t border-border bg-card px-4 py-3">
            <div className="flex gap-2 items-end">
              <Input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={t("inbox.typeMessage")}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                className="flex-1 h-10"
              />
              <Button size="icon" onClick={handleSend} disabled={!replyText.trim()} className="h-10 w-10 shrink-0" aria-label={t("inbox.sendAria")}>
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
