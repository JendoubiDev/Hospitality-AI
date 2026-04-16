"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Send, Sparkles, RotateCcw, ArrowDown, AlertCircle, Copy, Check, ThumbsUp, ThumbsDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";

const SUGGESTIONS: Record<string, string[]> = {
  en: [
    "Who's checking in today?",
    "How's revenue this month?",
    "Any overdue tasks?",
    "Show available rooms this weekend",
  ],
  it: [
    "Chi arriva oggi?",
    "Come va il fatturato questo mese?",
    "Ci sono task scadute?",
    "Camere disponibili questo weekend",
  ],
  de: [
    "Wer kommt heute an?",
    "Wie läuft der Umsatz diesen Monat?",
    "Gibt es überfällige Aufgaben?",
    "Verfügbare Zimmer dieses Wochenende",
  ],
  fr: [
    "Qui arrive aujourd'hui ?",
    "Chiffre d'affaires ce mois-ci ?",
    "Des tâches en retard ?",
    "Chambres disponibles ce weekend",
  ],
};

const PLACEHOLDERS: Record<string, string> = {
  en: "Ask anything about your property...",
  it: "Chiedi qualsiasi cosa sulla tua struttura...",
  de: "Fragen Sie etwas zu Ihrer Unterkunft...",
  fr: "Demandez ce que vous voulez...",
};

/** Animated 3-dot typing indicator */
function TypingDots() {
  return (
    <div className="flex items-center gap-1 py-2 px-1">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-2 w-2 rounded-full bg-muted-foreground/40"
          style={{
            animation: "typing-dot 1.2s ease-in-out infinite",
            animationDelay: `${i * 0.2}s`,
          }}
        />
      ))}
      <style>{`
        @keyframes typing-dot {
          0%, 60%, 100% { opacity: 0.3; transform: scale(0.8); }
          30% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}

/** Copy + Feedback buttons on AI messages */
function MessageActions({ text, messageId }: { text: string; messageId: string }) {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFeedback = (type: "up" | "down") => {
    setFeedback(type);
    // Could send to analytics/API in the future
  };

  return (
    <div className="flex items-center gap-0.5 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={handleCopy}>
        {copied ? <Check size={13} className="text-primary" /> : <Copy size={13} />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className={cn("h-7 w-7", feedback === "up" ? "text-primary" : "text-muted-foreground")}
        onClick={() => handleFeedback("up")}
      >
        <ThumbsUp size={13} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className={cn("h-7 w-7", feedback === "down" ? "text-destructive" : "text-muted-foreground")}
        onClick={() => handleFeedback("down")}
      >
        <ThumbsDown size={13} />
      </Button>
    </div>
  );
}

export default function AIPage() {
  const { t, locale } = useI18n();
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [input, setInput] = useState("");
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { messages, sendMessage, status, setMessages } = useChat({
    transport: new DefaultChatTransport({ api: "/api/assistant" }),
    onError: (err) => {
      if (err.message?.includes("429")) {
        setError(t("assistant.rateLimit"));
      } else {
        setError(t("assistant.error"));
      }
      setTimeout(() => setError(null), 5000);
    },
  });

  const suggestions = SUGGESTIONS[locale] || SUGGESTIONS.en;
  const placeholder = PLACEHOLDERS[locale] || PLACEHOLDERS.en;

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Auto-focus input on mount
  useEffect(() => {
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  // Scroll input into view when keyboard opens (mobile)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const handleFocus = () => {
      setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "end" }), 300);
    };
    el.addEventListener("focus", handleFocus);
    return () => el.removeEventListener("focus", handleFocus);
  }, []);

  // Cmd+J global shortcut to focus input
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "j") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    setShowScrollDown(scrollHeight - scrollTop - clientHeight > 100);
  };

  const scrollToBottom = () => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  };

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || status !== "ready") return;
    setError(null);
    sendMessage({ text: input });
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    inputRef.current?.focus();
  }, [input, status, sendMessage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleSuggestion = (text: string) => {
    if (status !== "ready") return;
    setError(null);
    sendMessage({ text });
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 -mx-4 lg:-mx-8 -mt-4 lg:-mt-8 -mb-20 lg:-mb-8">
      {/* Messages area */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto relative"
      >
        <div className="mx-auto max-w-2xl px-4 py-6">
          {/* Empty state */}
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center min-h-[50vh] text-center gap-5">
              <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center">
                <Sparkles size={28} className="text-primary" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">{t("nav.ai")}</h1>
                <p className="text-sm text-muted-foreground mt-1.5 max-w-sm">
                  {t("assistant.helpText")}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 w-full max-w-md">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => handleSuggestion(suggestion)}
                    className="text-left text-sm px-4 py-3 rounded-xl border border-border hover:bg-muted/50 text-foreground transition-colors h-full flex items-center"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>

              <p className="text-[10px] text-muted-foreground">
                Cmd+J
              </p>
            </div>
          )}

          {/* Messages */}
          {messages.length > 0 && (
            <div className="space-y-5">
              {messages.map((message) => {
                const text = message.parts
                  ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
                  .map((p) => p.text)
                  .join("") || "";

                if (!text) return null;
                const isUser = message.role === "user";

                return (
                  <div key={message.id} className={cn("group flex gap-3", isUser && "justify-end")}>
                    {!isUser && (
                      <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-1">
                        <Sparkles size={14} className="text-primary" />
                      </div>
                    )}
                    <div className="flex flex-col max-w-[85%]">
                      <div className={cn(
                        "text-sm leading-relaxed",
                        isUser
                          ? "bg-foreground text-background rounded-2xl rounded-br-md px-4 py-2.5"
                          : "text-foreground prose prose-sm prose-neutral dark:prose-invert max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
                      )}>
                        {isUser ? (
                          <div className="whitespace-pre-wrap break-words">{text}</div>
                        ) : (
                          <ReactMarkdown>{text}</ReactMarkdown>
                        )}
                      </div>
                      {/* Actions on AI messages */}
                      {!isUser && status !== "streaming" && (
                        <MessageActions text={text} messageId={message.id} />
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Typing indicator */}
              {status === "streaming" && (
                <div className="flex gap-3">
                  <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Sparkles size={14} className="text-primary" />
                  </div>
                  <TypingDots />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Scroll to bottom */}
        {showScrollDown && (
          <div className="sticky bottom-4 flex justify-center">
            <Button variant="outline" size="icon" className="rounded-full shadow-lg h-8 w-8 bg-background" onClick={scrollToBottom}>
              <ArrowDown size={14} />
            </Button>
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="px-4">
          <div className="mx-auto max-w-2xl">
            <Alert variant="destructive" className="mb-2">
              <AlertCircle size={14} />
              <AlertTitle className="text-xs">{error}</AlertTitle>
            </Alert>
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="bg-transparent pt-2">
        <div className="mx-auto max-w-2xl px-4 py-3">
          {messages.length > 0 && (
            <div className="flex justify-center mb-2">
              <Button variant="ghost" size="sm" onClick={() => setMessages([])} className="text-xs text-muted-foreground h-7">
                <RotateCcw size={12} className="mr-1.5" /> {t("assistant.newChat")}
              </Button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="relative">
            <Textarea
              ref={inputRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                const el = e.target;
                el.style.height = "auto";
                el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
              }}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              disabled={status !== "ready"}
              rows={1}
              className="resize-none rounded-2xl pr-12 min-h-[48px] max-h-[200px] bg-muted/30 focus:bg-background"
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
            Bedly AI
          </p>
        </div>
      </div>
    </div>
  );
}
