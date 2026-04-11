/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import {Send, Bot, User, Mic, MicOff, Copy, Check, Code, Link } from "lucide-react";
import { cn } from "@/lib/utils";

// Embed code component shown at end of setup
function EmbedSection({ propertyId }: { propertyId?: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const widgetUrl = `${baseUrl}${propertyId ? `?property=${propertyId}` : ""}`;
  const iframeCode = `<iframe src="${widgetUrl}" width="100%" height="700" frameborder="0" style="border-radius:16px;max-width:420px;"></iframe>`;
  const scriptCode = `<div id="bedly-widget"></div>\n<script src="${baseUrl}/widget.js" data-property="${propertyId || "default"}"></script>`;

  const handleCopy = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="space-y-3 mt-3">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Embed your booking widget
      </div>

      {/* Direct link */}
      <Card>
        <CardContent className="p-3 space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Link size={14} className="text-primary" />
            Direct Link
          </div>
          <div className="flex gap-2">
            <Input value={widgetUrl} readOnly className="text-xs font-mono" />
            <Button
              size="icon"
              variant="outline"
              onClick={() => handleCopy(widgetUrl, "link")}
            >
              {copied === "link" ? <Check size={16} /> : <Copy size={16} />}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* iFrame embed */}
      <Card>
        <CardContent className="p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Code size={14} className="text-primary" />
              iFrame Embed
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleCopy(iframeCode, "iframe")}
              className="h-7 text-xs"
            >
              {copied === "iframe" ? <Check size={14} /> : <Copy size={14} />}
              {copied === "iframe" ? "Copied!" : "Copy"}
            </Button>
          </div>
          <pre className="text-xs font-mono bg-muted/50 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all text-muted-foreground">
            {iframeCode}
          </pre>
        </CardContent>
      </Card>

      {/* Script embed */}
      <Card>
        <CardContent className="p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Code size={14} className="text-primary" />
              Script Embed
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleCopy(scriptCode, "script")}
              className="h-7 text-xs"
            >
              {copied === "script" ? <Check size={14} /> : <Copy size={14} />}
              {copied === "script" ? "Copied!" : "Copy"}
            </Button>
          </div>
          <pre className="text-xs font-mono bg-muted/50 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all text-muted-foreground">
            {scriptCode}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}

export default function OnboardingPage() {
  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/onboarding",
    }),
  });

  const welcomeMessage = {
    id: "welcome",
    role: "assistant" as const,
    text: "Welcome to Bedly! 🔑 I'm here to help you set up your property in just a few minutes. You can type or tap the microphone to speak.\n\nLet's start — what's the name of your property?",
  };

  const allMessages = [
    { id: welcomeMessage.id, role: welcomeMessage.role, parts: [{ type: "text" as const, text: welcomeMessage.text }] },
    ...messages,
  ];

  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Check if setup is complete (look for setupComplete tool result)
  const setupCompleteResult = messages.find((m) =>
    m.parts.some(
      (p) =>
        p.type === "tool-setupComplete" &&
        (p as { state?: string }).state === "result"
    )
  );
  const propertyId = setupCompleteResult
    ? (() => {
        const part = setupCompleteResult.parts.find(
          (p) => p.type === "tool-setupComplete"
        );
        return (part as { result?: { propertyId?: string } })?.result?.propertyId;
      })()
    : undefined;

  // Check speech recognition support
  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setSpeechSupported(!!SR);
  }, []);

  const toggleListening = useCallback(async () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    // Request microphone access first to ensure the correct device is used
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Stop the stream immediately — we just need the permission grant
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      // If mic access denied, don't proceed
      return;
    }

    const recognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results as any)
        .map((result: any) => result[0].transcript)
        .join("");
      setInput(transcript);

      // If final result, auto-send
      if (event.results[event.results.length - 1].isFinal) {
        setIsListening(false);
        if (transcript.trim() && status === "ready") {
          sendMessage({ text: transcript.trim() });
          setInput("");
        }
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }, [isListening, status, sendMessage]);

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
            <span className="font-bold text-inherit">B</span>
            <span className="font-bold text-foreground">Bedly</span>
            <Badge variant="secondary" className="text-sm">Setup</Badge>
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
                          <div key={i}>
                            <div className="flex items-center gap-2 py-1">
                              {state === "result" ? (
                                <Badge variant="success" className="text-sm">{label.done}</Badge>
                              ) : (
                                <>
                                  <Spinner className="h-3 w-3" />
                                  <span className="text-xs text-muted-foreground">{label.loading}</span>
                                </>
                              )}
                            </div>
                            {/* Show embed codes after setupComplete */}
                            {toolName === "setupComplete" && state === "result" && (
                              <EmbedSection propertyId={propertyId} />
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
            placeholder={
              isListening
                ? "Listening..."
                : status !== "ready"
                ? "Waiting for response..."
                : "Type or tap the mic to speak..."
            }
            disabled={status !== "ready" && !isListening}
            className={cn("flex-1", isListening && "border-primary ring-2 ring-primary/20")}
          />

          {/* Mic button */}
          {speechSupported && (
            <Button
              type="button"
              size="icon"
              variant={isListening ? "default" : "outline"}
              onClick={toggleListening}
              disabled={status !== "ready" && !isListening}
              className={cn(isListening && "bg-primary animate-pulse")}
            >
              {isListening ? <MicOff size={18} /> : <Mic size={18} />}
            </Button>
          )}

          {/* Send button */}
          <Button type="submit" size="icon" disabled={!input.trim() || status !== "ready"}>
            <Send size={18} />
          </Button>
        </form>
      </div>
    </div>
  );
}
