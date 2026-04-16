"use client";

import { useRef, useEffect, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Send, Sparkles, RotateCcw, ArrowDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

const SUGGESTIONS: Record<string, string[]> = {
  en: [
    "Who's checking in today?",
    "How's revenue this month?",
    "Any overdue tasks?",
    "Show me available rooms for this weekend",
    "What's my occupancy rate?",
    "Any unread messages?",
  ],
  it: [
    "Chi arriva oggi?",
    "Come va il fatturato questo mese?",
    "Ci sono task scadute?",
    "Mostrami le camere disponibili per questo weekend",
    "Qual è il tasso di occupazione?",
    "Ci sono messaggi non letti?",
  ],
  de: [
    "Wer kommt heute an?",
    "Wie läuft der Umsatz diesen Monat?",
    "Gibt es überfällige Aufgaben?",
    "Zeige verfügbare Zimmer für dieses Wochenende",
    "Wie hoch ist die Auslastung?",
    "Gibt es ungelesene Nachrichten?",
  ],
  fr: [
    "Qui arrive aujourd'hui ?",
    "Comment va le chiffre d'affaires ce mois-ci ?",
    "Des tâches en retard ?",
    "Montre-moi les chambres disponibles ce weekend",
    "Quel est le taux d'occupation ?",
    "Des messages non lus ?",
  ],
};

const PLACEHOLDERS: Record<string, string> = {
  en: "Ask anything about your property...",
  it: "Chiedi qualsiasi cosa sulla tua struttura...",
  de: "Fragen Sie etwas zu Ihrer Unterkunft...",
  fr: "Demandez ce que vous voulez...",
};

export default function AIPage() {
  const { t, locale } = useI18n();
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [input, setInput] = useState("");
  const [showScrollDown, setShowScrollDown] = useState(false);

  const { messages, sendMessage, status, setMessages } = useChat({
    transport: new DefaultChatTransport({ api: "/api/assistant" }),
  });

  const suggestions = SUGGESTIONS[locale] || SUGGESTIONS.en;
  const placeholder = PLACEHOLDERS[locale] || PLACEHOLDERS.en;

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Detect if scrolled up
  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    setShowScrollDown(scrollHeight - scrollTop - clientHeight > 100);
  };

  const scrollToBottom = () => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || status !== "ready") return;
    sendMessage({ text: input });
    setInput("");
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleSuggestion = (text: string) => {
    if (status !== "ready") return;
    sendMessage({ text });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-theme(spacing.16))] lg:h-[calc(100vh-theme(spacing.20))] -mb-20 lg:-mb-8">
      {/* Messages area */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto"
      >
        <div className="mx-auto max-w-2xl px-4 py-6">
          {/* Empty state */}
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-6">
              <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center">
                <Sparkles size={28} className="text-primary" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">{t("assistant.title")}</h1>
                <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                  {t("assistant.helpText")}
                </p>
              </div>

              {/* Suggestion grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => handleSuggestion(suggestion)}
                    className="text-left text-sm px-4 py-3 rounded-xl border border-border bg-background hover:bg-muted/50 text-foreground transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Messages */}
          {messages.length > 0 && (
            <div className="space-y-6">
              {messages.map((message) => {
                const text = message.parts
                  ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
                  .map((p) => p.text)
                  .join("") || "";

                if (!text) return null;

                const isUser = message.role === "user";

                return (
                  <div key={message.id} className={cn("flex gap-3", isUser && "justify-end")}>
                    {!isUser && (
                      <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                        <Sparkles size={14} className="text-primary" />
                      </div>
                    )}
                    <div className={cn(
                      "text-sm leading-relaxed max-w-[80%]",
                      isUser
                        ? "bg-foreground text-background rounded-2xl rounded-br-md px-4 py-2.5"
                        : "text-foreground"
                    )}>
                      <div className="whitespace-pre-wrap break-words">{text}</div>
                    </div>
                  </div>
                );
              })}

              {/* Streaming indicator */}
              {status === "streaming" && (
                <div className="flex gap-3">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Sparkles size={14} className="text-primary" />
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Spinner className="h-4 w-4" />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Scroll to bottom button */}
      {showScrollDown && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2">
          <Button variant="outline" size="icon" className="rounded-full shadow-lg h-8 w-8" onClick={scrollToBottom}>
            <ArrowDown size={14} />
          </Button>
        </div>
      )}

      {/* Input area */}
      <div className="border-t border-border bg-background">
        <div className="mx-auto max-w-2xl px-4 py-3">
          {/* New chat button when messages exist */}
          {messages.length > 0 && (
            <div className="flex justify-center mb-2">
              <Button variant="ghost" size="sm" onClick={() => setMessages([])} className="text-xs text-muted-foreground">
                <RotateCcw size={12} className="mr-1" /> {t("assistant.title")}
              </Button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="relative">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              disabled={status !== "ready"}
              rows={1}
              className={cn(
                "w-full resize-none rounded-2xl border border-input bg-muted/30 px-4 py-3 pr-12 text-sm",
                "placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:bg-background",
                "min-h-[48px] max-h-[200px]",
                "transition-colors"
              )}
              style={{ height: "48px" }}
              onInput={(e) => {
                const el = e.currentTarget;
                el.style.height = "48px";
                el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
              }}
            />
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim() || status !== "ready"}
              className="absolute right-2 bottom-2 h-8 w-8 rounded-xl"
            >
              <Send size={14} />
            </Button>
          </form>

          <p className="text-[10px] text-muted-foreground text-center mt-2">
            Bedly AI · Claude Sonnet
          </p>
        </div>
      </div>
    </div>
  );
}
