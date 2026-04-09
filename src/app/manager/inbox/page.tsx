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
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

const channelIcons: Record<string, ReactNode> = {
  whatsapp: <MessageCircle size={14} />,
  email: <Mail size={14} />,
  airbnb: <Home size={14} />,
  "booking.com": <Globe size={14} />,
};

export default function InboxPage() {
  const [conversations] = useState(MOCK_MESSAGES);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [sentMessages, setSentMessages] = useState<Record<string, { id: string; role: string; text: string; time: string }[]>>({});

  const selected = conversations.find((c) => c.id === selectedId);
  const unreadCount = conversations.filter((m) => m.unread).length;

  const allMessages = selected
    ? [...selected.messages, ...(sentMessages[selected.id] || [])]
    : [];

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
        setReplyText(data.suggestion);
      }
    } catch { /* ignore */ }
    setLoadingAi(false);
  };

  const handleSend = async () => {
    if (!replyText.trim() || !selected) return;
    const text = replyText;
    setReplyText("");
    setAiSuggestion(null);

    const newMsg = { id: `sent-${Date.now()}`, role: "manager", text, time: "Just now" };
    setSentMessages((prev) => ({
      ...prev,
      [selected.id]: [...(prev[selected.id] || []), newMsg],
    }));

    // Also send to API for real conversations
    if (selected.booking_ref) {
      fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: "00000000-0000-0000-0000-000000000001",
          sender: "manager",
          content: text,
          channel: "web",
        }),
      }).catch(() => {});
    }
  };

  // Mobile: show list or conversation
  // Desktop: show both side by side
  return (
    <div className="p-4 lg:p-0 h-[calc(100vh-130px)] lg:h-[calc(100vh-80px)]">
      <div className="flex h-full gap-4">
        {/* Conversation list */}
        <div className={cn(
          "w-full lg:w-80 lg:shrink-0 lg:block overflow-y-auto",
          selectedId ? "hidden lg:block" : "block"
        )}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">Inbox</h2>
            <Badge>{unreadCount}</Badge>
          </div>

          <div className="space-y-2">
            {conversations.map((conv) => (
              <Card
                key={conv.id}
                className={cn(
                  "cursor-pointer transition-colors",
                  conv.unread ? "border-primary/30 bg-primary/5" : "",
                  selectedId === conv.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                )}
                onClick={() => {
                  setSelectedId(conv.id);
                  setAiSuggestion(conv.aiSuggestion || null);
                  setReplyText("");
                }}
              >
                <CardContent className="flex items-start gap-3 p-3">
                  <div className="h-9 w-9 shrink-0 rounded-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">
                    {conv.guest_name.split(" ").map((n) => n[0]).join("")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn("text-sm truncate", conv.unread ? "font-bold text-foreground" : "font-medium text-card-foreground")}>
                        {conv.guest_name}
                      </span>
                      <span className="text-xs text-muted-foreground shrink-0">{conv.time}</span>
                    </div>
                    <p className={cn("text-xs truncate mt-0.5", conv.unread ? "text-foreground" : "text-muted-foreground")}>
                      {conv.preview}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <Badge variant="secondary" className="text-[10px] py-0 h-5">
                        {channelIcons[conv.channel]} {conv.channel}
                      </Badge>
                      {conv.aiSuggestion && !sentMessages[conv.id]?.length && (
                        <Badge variant="default" className="text-[10px] py-0 h-5">
                          <Sparkles size={10} /> AI reply
                        </Badge>
                      )}
                    </div>
                  </div>
                  {conv.unread && <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Conversation detail */}
        {selectedId && selected ? (
          <Card className={cn(
            "flex-1 flex flex-col overflow-hidden",
            selectedId ? "flex" : "hidden lg:flex"
          )}>
            {/* Header */}
            <div className="flex items-center gap-3 p-4 border-b border-border">
              <Button variant="ghost" size="icon" className="lg:hidden shrink-0" onClick={() => setSelectedId(null)}>
                <ArrowLeft size={18} />
              </Button>
              <div className="h-9 w-9 shrink-0 rounded-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">
                {selected.guest_name.split(" ").map((n) => n[0]).join("")}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-foreground text-sm">{selected.guest_name}</div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary" className="text-[10px] py-0 h-4">
                    {channelIcons[selected.channel]} {selected.channel}
                  </Badge>
                  {selected.booking_ref && <span>#{selected.booking_ref}</span>}
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {allMessages.map((msg) => (
                <div key={msg.id || msg.time} className={cn("flex gap-3 max-w-[85%]", msg.role === "guest" ? "mr-auto" : "ml-auto flex-row-reverse")}>
                  <div className={cn(
                    "h-8 w-8 rounded-full flex items-center justify-center shrink-0",
                    msg.role === "guest" ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground"
                  )}>
                    <User size={14} />
                  </div>
                  <div>
                    <div className={cn(
                      "rounded-2xl px-4 py-3 text-sm leading-relaxed",
                      msg.role === "guest"
                        ? "bg-card border border-border text-foreground"
                        : "bg-primary text-primary-foreground"
                    )}>
                      {msg.text}
                    </div>
                    <div className={cn("text-[10px] mt-1 px-1", msg.role === "guest" ? "text-muted-foreground" : "text-muted-foreground text-right")}>
                      {msg.time}
                    </div>
                  </div>
                </div>
              ))}

              {/* AI suggestion banner */}
              {aiSuggestion && !sentMessages[selected.id]?.some(m => m.text === aiSuggestion) && (
                <div className="mt-2">
                  <Card className="border-primary/20 bg-primary/5">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center gap-1.5">
                        <Bot size={14} className="text-primary" />
                        <span className="text-xs font-semibold text-primary">AI Suggested Reply</span>
                      </div>
                      <p className="text-sm text-foreground leading-relaxed">{aiSuggestion}</p>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => { setReplyText(aiSuggestion); handleSend(); }}>
                          <Check size={14} /> Send
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => { setReplyText(aiSuggestion); setAiSuggestion(null); }}>
                          <Edit3 size={14} /> Edit first
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>

            {/* Reply input */}
            <div className="border-t border-border p-3">
              <div className="flex gap-2">
                <Input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Type a reply..."
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                  className="flex-1"
                />
                <Button
                  size="icon"
                  variant="outline"
                  onClick={generateAiReply}
                  disabled={loadingAi}
                  title="Generate AI reply"
                >
                  {loadingAi ? <Spinner className="h-4 w-4" /> : <Sparkles size={18} className="text-primary" />}
                </Button>
                <Button size="icon" onClick={handleSend} disabled={!replyText.trim()}>
                  <Send size={18} />
                </Button>
              </div>
            </div>
          </Card>
        ) : (
          <Card className="hidden lg:flex flex-1 items-center justify-center">
            <CardContent className="text-center space-y-2">
              <MessageCircle size={32} className="mx-auto text-muted-foreground" />
              <p className="text-muted-foreground text-sm">Select a conversation</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
