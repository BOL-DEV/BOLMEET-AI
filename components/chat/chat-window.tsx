"use client";

import * as React from "react";
import { 
  Send, 
  Loader2, 
  Sparkles, 
  AlertCircle,
  HelpCircle,
  Brain,
  MessageSquare
} from "lucide-react";
import { Message } from "./message";
import { Button } from "@/components/ui/button";

interface Source {
  content: string;
  similarity: number;
  sourceType: string;
  metadata: {
    speaker?: string;
    timestamp?: string;
    meetingTitle?: string;
    sourceReference?: string;
  };
}

interface MessageType {
  id: string;
  role: string;
  content: string;
  sources?: Source[] | any;
  createdAt?: string;
}

interface ChatWindowProps {
  conversationId: string;
  organizationId?: string | null;
}

export function ChatWindow({ conversationId, organizationId = null }: ChatWindowProps) {
  const [messages, setMessages] = React.useState<MessageType[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isSending, setIsSending] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Auto-scroll ref
  const bottomRef = React.useRef<HTMLDivElement>(null);

  const fetchMessages = React.useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/chat/messages?conversationId=${conversationId}`);
      if (!res.ok) {
        throw new Error("Failed to load message history");
      }
      const data = await res.json();
      if (data.status === "success") {
        setMessages(data.messages);
      }
    } catch (err: any) {
      console.error("[ChatWindow] Fetch messages failed:", err);
      setErrorMsg(err.message || "Could not retrieve conversation history.");
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, [conversationId]);

  React.useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Scroll to bottom whenever messages list expands
  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isSending) return;

    const userText = input.trim();
    setInput("");
    setIsSending(true);
    setErrorMsg(null);

    // 1. Add user message locally as optimistic update
    const tempUserMsgId = `temp-user-${Date.now()}`;
    setMessages(prev => [...prev, {
      id: tempUserMsgId,
      role: "user",
      content: userText,
    }]);

    try {
      // 2. Post query and establish readable stream response
      const response = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, content: userText }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Chat request failed");
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder("utf-8");

      if (!reader) {
        throw new Error("No readable stream response reader");
      }

      // 3. Add assistant placeholder locally
      const tempAssistantId = "streaming-placeholder";
      setMessages(prev => [...prev, {
        id: tempAssistantId,
        role: "assistant",
        content: "",
      }]);

      let assistantText = "";

      // 4. Stream loop
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        
        // Parse Server-Sent Events (SSE) format "data: {...}\n\n"
        const lines = chunk.split("\n");
        for (const line of lines) {
          if (line.trim().startsWith("data: ")) {
            try {
              const dataStr = line.substring(line.indexOf("{"));
              const parsed = JSON.parse(dataStr);
              if (parsed.text) {
                assistantText += parsed.text;
                // Update local state in real-time
                setMessages(prev => prev.map(m => m.id === tempAssistantId ? {
                  ...m,
                  content: assistantText,
                } : m));
              }
            } catch (_) {}
          }
        }
      }

      // 5. Stream complete, reload final messages list from server
      // This swaps the temporary placeholders with actual DB records holding retrieved sources!
      await fetchMessages(true);
    } catch (err: any) {
      console.error("[ChatWindow] Send failed:", err);
      setErrorMsg(err.message || "Failed to dispatch message. Please retry.");
      // Clear optimism on error
      setMessages(prev => prev.filter(m => !m.id.startsWith("temp-user") && m.id !== "streaming-placeholder"));
    } finally {
      setIsSending(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full flex flex-col items-center justify-center min-h-[400px] text-center space-y-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-xs text-muted-foreground animate-pulse">Syncing conversation stream...</p>
      </div>
    );
  }

  // Find sources to render for assistant replies:
  // In our schema, user messages hold the sources that were queried.
  // We can locate the sources by matching assistant replies to the preceding user message's sources.
  const getSourcesForAssistantIndex = (idx: number): Source[] | null => {
    const msg = messages[idx];
    if (msg.role !== "assistant") return null;
    
    // Look up the preceding message (the user message) to extract its sources
    const prevMsg = messages[idx - 1];
    if (prevMsg && prevMsg.role === "user" && prevMsg.sources) {
      return prevMsg.sources as Source[];
    }
    return null;
  };

  return (
    <div className="flex flex-col h-[calc(100vh-10rem)] border border-border bg-card/20 rounded-xl overflow-hidden relative">
      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 min-w-0">
        {errorMsg && (
          <div className="p-3.5 bg-destructive/10 border border-destructive/25 text-destructive rounded-lg text-xs flex items-start space-x-2 animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground/60 py-16">
            <MessageSquare className="w-10 h-10 mb-3 text-muted-foreground/35 stroke-1" />
            <span className="text-xs font-bold text-foreground/80">Conversation Workspace Active</span>
            <p className="text-[10px] mt-1 max-w-[280px] leading-relaxed">
              Ask about past meetings, key decisions, or assigned tasks. The Brain will answer using semantic context.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/10">
            {messages.map((msg, index) => (
              <Message 
                key={msg.id} 
                message={msg} 
                sourcesToRender={getSourcesForAssistantIndex(index)}
              />
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input panel bar */}
      <div className="p-4 bg-card/50 border-t border-border/80">
        <form onSubmit={handleSend} className="flex gap-2 max-w-4xl mx-auto">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your question about meetings..."
            disabled={isSending}
            required
            className="flex-1 text-xs sm:text-sm bg-secondary/50 border border-border/80 px-4 py-2.5 rounded-lg outline-none focus:border-primary focus:bg-secondary/25 transition-all text-foreground font-semibold placeholder:text-muted-foreground/50"
          />

          <Button
            type="submit"
            disabled={isSending || !input.trim()}
            className="bg-primary hover:bg-primary/95 text-primary-foreground font-bold shadow flex items-center justify-center px-4 shrink-0"
          >
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
