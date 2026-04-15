"use client";

import { useRef, useEffect, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Send, X, Sparkles, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

const placeholders: Record<string, string> = {
  en: "Ask anything about your property...",
  it: "Chiedi qualsiasi cosa sulla tua struttura...",
  de: "Fragen Sie etwas zu Ihrer Unterkunft...",
  fr: "Demandez ce que vous voulez...",
};

interface AssistantChatProps {
  onClose: () => void;
}

export function AssistantChat({ onClose }: AssistantChatProps) {
  const { locale } = useI18n();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState("");

  const { messages, sendMessage, status, setMessages } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/assistant",
    }),
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || status !== "ready") return;
    sendMessage({ text: input });
    setInput("");
  };

  const handleReset = () => {
    setMessages([]);
  };

  const handleSuggestion = (text: string) => {
    if (status !== "ready") return;
    sendMessage({ text });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-background">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Sparkles size={16} className="text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Bedly Assistant</h3>
            <p className="text-xs text-muted-foreground">AI-powered help</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <Button variant="ghost" size="icon" onClick={handleReset} className="h-8 w-8">
              <RotateCcw size={14} />
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
            <X size={16} />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-3 py-8">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Sparkles size={24} className="text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                {locale === "it" ? "Ciao! Come posso aiutarti?" :
                 locale === "de" ? "Hallo! Wie kann ich helfen?" :
                 locale === "fr" ? "Bonjour ! Comment puis-je vous aider ?" :
                 "Hi! How can I help you?"}
              </p>
              <p className="text-xs text-muted-foreground mt-1 max-w-[280px]">
                {locale === "it" ? "Chiedimi informazioni su prenotazioni, ospiti, statistiche, camere e impostazioni." :
                 locale === "de" ? "Fragen Sie mich zu Buchungen, Gästen, Statistiken, Zimmern und Einstellungen." :
                 locale === "fr" ? "Interrogez-moi sur les réservations, clients, statistiques, chambres et paramètres." :
                 "Ask me about bookings, guests, stats, rooms, and settings."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 mt-2 justify-center">
              {[
                locale === "it" ? "Chi arriva oggi?" : locale === "de" ? "Wer kommt heute an?" : locale === "fr" ? "Qui arrive aujourd\u2019hui ?" : "Who\u2019s checking in today?",
                locale === "it" ? "Come va questo mese?" : locale === "de" ? "Wie läuft dieser Monat?" : locale === "fr" ? "Comment va ce mois ?" : "How\u2019s this month going?",
                locale === "it" ? "Task in sospeso?" : locale === "de" ? "Offene Aufgaben?" : locale === "fr" ? "Tâches en attente ?" : "Any pending tasks?",
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => handleSuggestion(suggestion)}
                  className="text-xs px-3 py-1.5 rounded-full border border-border bg-background hover:bg-muted text-foreground transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) => {
          const text = message.parts
            ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
            .map((p) => p.text)
            .join("") || "";

          if (!text) return null;

          return (
            <div
              key={message.id}
              className={cn(
                "flex",
                message.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm",
                  message.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground"
                )}
              >
                <div className="whitespace-pre-wrap break-words">{text}</div>
              </div>
            </div>
          );
        })}

        {status === "streaming" && (
          <div className="flex justify-start">
            <div className="bg-muted rounded-2xl px-4 py-2.5">
              <Spinner className="h-4 w-4" />
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-border p-3 flex gap-2 bg-background"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholders[locale] || placeholders.en}
          disabled={status !== "ready"}
          className="flex-1"
          autoFocus
        />
        <Button type="submit" size="icon" disabled={!input.trim() || status !== "ready"}>
          <Send size={16} />
        </Button>
      </form>
    </div>
  );
}
