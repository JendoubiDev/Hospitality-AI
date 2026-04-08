"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Key, Send, Bot, User } from "lucide-react";
import { cn } from "@/lib/utils";

export default function OnboardingPage() {
  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/onboarding",
    }),
  });

  const welcomeMessage = {
    id: "welcome",
    role: "assistant" as const,
    text: "Welcome to KeyStay! 🔑 I'm here to help you set up your property in just a few minutes.\n\nLet's start — what's the name of your property?",
  };

  const allMessages = [
    { id: welcomeMessage.id, role: welcomeMessage.role, parts: [{ type: "text" as const, text: welcomeMessage.text }] },
    ...messages,
  ];

  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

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

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border">
        <div className="mx-auto max-w-2xl flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Key size={20} className="text-primary" />
            <span className="font-bold text-foreground">KeyStay</span>
            <Badge variant="secondary" className="text-xs">Setup</Badge>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Bot size={14} />
            <span>AI-powered onboarding</span>
          </div>
        </div>
      </header>

      {/* Chat messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl px-4 py-6 space-y-4">
          {allMessages.map((message) => {
            const isUser = message.role === "user";
            return (
              <div
                key={message.id}
                className={cn(
                  "flex gap-3",
                  isUser ? "flex-row-reverse" : "flex-row"
                )}
              >
                {/* Avatar */}
                <div
                  className={cn(
                    "h-8 w-8 rounded-full flex items-center justify-center shrink-0",
                    isUser
                      ? "bg-foreground text-background"
                      : "bg-primary/10 text-primary"
                  )}
                >
                  {isUser ? <User size={16} /> : <Bot size={16} />}
                </div>

                {/* Message */}
                <Card
                  className={cn(
                    "max-w-[80%]",
                    isUser ? "bg-foreground text-background border-foreground" : ""
                  )}
                >
                  <CardContent className="p-3">
                    {message.parts.map((part, i) => {
                      if (part.type === "text") {
                        return (
                          <div
                            key={i}
                            className={cn(
                              "text-sm leading-relaxed whitespace-pre-wrap",
                              isUser ? "text-background" : "text-foreground"
                            )}
                          >
                            {part.text}
                          </div>
                        );
                      }
                      // Handle tool parts (v6 pattern: tool-<toolName>)
                      if (part.type.startsWith("tool-")) {
                        const toolName = part.type.replace("tool-", "");
                        const state = (part as { state?: string }).state;
                        const labels: Record<string, { loading: string; done: string }> = {
                          createProperty: { loading: "Creating property...", done: "Property created" },
                          createRoom: { loading: "Adding room...", done: "Room added" },
                          createExtra: { loading: "Adding extra...", done: "Extra added" },
                          setupComplete: { loading: "Finishing setup...", done: "Setup complete!" },
                          generateDescription: { loading: "Generating description...", done: "Description ready" },
                        };
                        const label = labels[toolName] || { loading: "Working...", done: "Done" };
                        return (
                          <div key={i} className="flex items-center gap-2 py-1">
                            {state === "result" ? (
                              <Badge variant="success" className="text-xs">{label.done}</Badge>
                            ) : (
                              <>
                                <Spinner className="h-3 w-3" />
                                <span className="text-xs text-muted-foreground">{label.loading}</span>
                              </>
                            )}
                          </div>
                        );
                      }
                      return null;
                    })}
                  </CardContent>
                </Card>
              </div>
            );
          })}

          {/* Typing indicator */}
          {status === "streaming" && (
            <div className="flex gap-3">
              <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Bot size={16} className="text-primary" />
              </div>
              <Card>
                <CardContent className="p-3 flex items-center gap-2">
                  <Spinner className="h-4 w-4" />
                  <span className="text-sm text-muted-foreground">Thinking...</span>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Input */}
      <div className="sticky bottom-0 border-t border-border bg-background">
        <form onSubmit={handleSubmit} className="mx-auto max-w-2xl px-4 py-3 flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={status !== "ready" ? "Waiting for response..." : "Type your message..."}
            disabled={status !== "ready"}
            className="flex-1"
          />
          <Button type="submit" size="icon" disabled={!input.trim() || status !== "ready"}>
            <Send size={18} />
          </Button>
        </form>
      </div>
    </div>
  );
}
