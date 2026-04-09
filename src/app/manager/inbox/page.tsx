"use client";

import { useState } from "react";
import { MOCK_MESSAGES, type InboxConversation } from "@/lib/mock-data";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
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
  User,
  Search,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

const channelIcons: Record<string, ReactNode> = {
  whatsapp: <MessageCircle size={12} />,
  email: <Mail size={12} />,
  airbnb: <Home size={12} />,
  "booking.com": <Globe size={12} />,
};

type Filter = "all" | "unread";

export default function InboxPage() {
  const [conversations, setConversations] = useState(MOCK_MESSAGES);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sentMessages, setSentMessages] = useState<Record<string, { id: string; role: string; text: string; time: string }[]>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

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

  // Count unread messages per conversation (messages from guest that are newer than last manager message)
  const getUnreadCount = (conv: InboxConversation): number => {
    const allMsgs = [...conv.messages, ...(sentMessages[conv.id] || [])];
    const lastManagerIdx = allMsgs.map((m, i) => m.role === "manager" ? i : -1).filter((i) => i >= 0).pop() ?? -1;
    return allMsgs.filter((m, i) => i > lastManagerIdx && m.role === "guest").length;
  };

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    setSendError(null);
    setAiError(null);
    const conv = conversations.find((c) => c.id === id);
    if (conv) {
      setAiSuggestion(conv.aiSuggestion || null);
      setReplyText("");
      // Clear unread indicator
      if (conv.unread) {
        setConversations((prev) => prev.map((c) => c.id === id ? { ...c, unread: false } : c));
      }
    }
  };

  const generateAiReply = async () => {
    if (!selected) return;
    setLoadingAi(true);
    setAiError(null);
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
      } else {
        setAiError("Could not generate a suggestion. Try again.");
      }
    } catch {
      setAiError("Failed to generate AI reply. Please try again.");
    }
    setLoadingAi(false);
  };

  const handleSend = async () => {
    if (!replyText.trim() || !selected) return;
    const text = replyText;
    setReplyText("");
    setAiSuggestion(null);
    setSendError(null);

    const newMsg = { id: `sent-${Date.now()}`, role: "manager", text, time: "Just now" };
    setSentMessages((prev) => ({
      ...prev,
      [selected.id]: [...(prev[selected.id] || []), newMsg],
    }));

    if (selected.booking_ref) {
      try {
        const res = await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            propertyId: "00000000-0000-0000-0000-000000000001",
            sender: "manager",
            content: text,
            channel: "web",
          }),
        });
        if (!res.ok) throw new Error("Send failed");
      } catch {
        setSendError("Message failed to send. It may not have been saved.");
      }
    }
  };

  return (
    <div className="p-4 lg:p-0 h-[calc(100vh-180px)] lg:h-[calc(100vh-73px)]">
      <div className="flex h-full gap-0 lg:gap-0">
        {/* Conversation list */}
        <div className={cn(
          "w-full lg:w-96 lg:shrink-0 lg:block lg:border-r lg:border-border overflow-hidden flex flex-col",
          selectedId ? "hidden lg:flex" : "flex"
        )}>
          {/* Header */}
          <div className="px-4 pt-4 pb-2">
            <h2 className="text-xl font-bold text-foreground">Messages</h2>
          </div>

          {/* Search */}
          <div className="px-4 pb-3">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search conversations..."
                className="pl-9 h-9 text-sm"
              />
            </div>
          </div>

          {/* Filters */}
          <div className="px-4 pb-3 flex gap-2">
            {(["all", "unread"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-semibold transition-colors capitalize",
                  filter === f
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                )}
              >
                {f}
                {f === "unread" && unreadCount > 0 && ` (${unreadCount})`}
              </button>
            ))}
          </div>

          <Separator />

          {/* Conversation list */}
          <div className="flex-1 overflow-y-auto">
            {filteredConversations.length === 0 ? (
              <div className="text-center py-12 text-sm text-muted-foreground">
                {searchQuery
                  ? `No results for '${searchQuery}'`
                  : "No conversations found"}
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const lastMsg = conv.messages[conv.messages.length - 1];
                const hasSent = sentMessages[conv.id]?.length > 0;
                const initials = conv.guest_name.split(" ").map((n) => n[0]).join("");
                const msgUnreadCount = getUnreadCount(conv);

                return (
                  <div
                    key={conv.id}
                    onClick={() => handleSelectConversation(conv.id)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors border-b border-border/50",
                      selectedId === conv.id ? "bg-primary/5" : "hover:bg-muted/50",
                    )}
                  >
                    {/* Avatar */}
                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center shrink-0 text-sm font-bold text-foreground">
                      {initials}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn("text-sm truncate", conv.unread ? "font-bold text-foreground" : "font-medium text-foreground")}>
                          {conv.guest_name}
                        </span>
                        <span className={cn("text-xs shrink-0", conv.unread ? "text-primary font-semibold" : "text-muted-foreground")}>
                          {conv.time}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className={cn("text-xs truncate", conv.unread ? "text-foreground" : "text-muted-foreground")}>
                          {hasSent && <span className="text-primary">✓✓ </span>}
                          {lastMsg?.role === "manager" || hasSent ? "" : ""}{conv.preview}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {conv.unread && msgUnreadCount > 0 && (
                            <span className="h-5 min-w-5 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                              {msgUnreadCount}
                            </span>
                          )}
                        </div>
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
              <Button variant="ghost" size="icon" className="lg:hidden shrink-0 h-8 w-8" onClick={() => setSelectedId(null)}>
                <ArrowLeft size={18} />
              </Button>
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center text-xs font-bold text-foreground shrink-0">
                {selected.guest_name.split(" ").map((n) => n[0]).join("")}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-foreground text-sm">{selected.guest_name}</div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">{channelIcons[selected.channel]} {selected.channel}</span>
                  {selected.booking_ref && <span>· #{selected.booking_ref}</span>}
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/20">
              {allMessages.map((msg) => (
                <div key={msg.id || msg.time} className={cn("flex gap-3 max-w-[80%]", msg.role === "guest" ? "mr-auto" : "ml-auto flex-row-reverse")}>
                  <div>
                    <div className={cn(
                      "rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm break-words",
                      msg.role === "guest"
                        ? "bg-card text-foreground rounded-tl-md"
                        : "bg-primary text-primary-foreground rounded-tr-md"
                    )}>
                      {msg.text}
                    </div>
                    <div className={cn("text-[10px] mt-1 px-1", msg.role === "guest" ? "text-muted-foreground" : "text-muted-foreground text-right")}>
                      {msg.role !== "guest" && <span className="text-primary mr-1">✓✓</span>}
                      {msg.time}
                    </div>
                  </div>
                </div>
              ))}

              {/* AI suggestion */}
              {aiSuggestion && !sentMessages[selected.id]?.some(m => m.text === aiSuggestion) && (
                <div className="ml-auto max-w-[80%]">
                  <Card className="border-primary/20 bg-primary/5 shadow-sm">
                    <CardContent className="p-3 space-y-2">
                      <div className="flex items-center gap-1.5">
                        <Bot size={12} className="text-primary" />
                        <span className="text-[10px] font-semibold text-primary uppercase tracking-wider">AI Draft</span>
                      </div>
                      <p className="text-sm text-foreground leading-relaxed break-words">{aiSuggestion}</p>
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

              {/* AI error */}
              {aiError && (
                <div className="ml-auto max-w-[80%]">
                  <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                    <AlertCircle size={14} />
                    <span>{aiError}</span>
                  </div>
                </div>
              )}

              {/* Send error */}
              {sendError && (
                <div className="ml-auto max-w-[80%]">
                  <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                    <AlertCircle size={14} />
                    <span>{sendError}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Reply input */}
            <div className="border-t border-border bg-card px-4 py-3">
              <div className="flex gap-2 items-end">
                <Input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Type a message..."
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                  className="flex-1 h-10"
                />
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={generateAiReply}
                  disabled={loadingAi}
                  className="h-10 w-10 shrink-0"
                  title="AI suggest"
                >
                  {loadingAi ? <Spinner className="h-4 w-4" /> : <Sparkles size={18} className="text-primary" />}
                </Button>
                <Button size="icon" onClick={handleSend} disabled={!replyText.trim()} className="h-10 w-10 shrink-0">
                  <Send size={18} />
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="hidden lg:flex flex-1 items-center justify-center bg-muted/10">
            <div className="text-center space-y-2">
              <MessageCircle size={40} className="mx-auto text-muted-foreground/30" />
              <p className="text-muted-foreground text-sm">Select a conversation to start messaging</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
