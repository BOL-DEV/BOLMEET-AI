"use client";

import * as React from "react";
import { 
  Brain, 
  Plus, 
  MessageSquare, 
  Trash2, 
  Loader2, 
  Sparkles, 
  AlertCircle 
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChatWindow } from "@/components/chat/chat-window";
import { useSearchParams, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface Conversation {
  id: string;
  title: string;
  createdAt: string;
}

function ChatDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeConversationId = searchParams.get("id");

  const [conversations, setConversations] = React.useState<Conversation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isCreating, setIsCreating] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [showHistoryMobile, setShowHistoryMobile] = React.useState(false);

  const fetchConversations = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/chat/conversations");
      if (!res.ok) {
        throw new Error("Failed to load conversations list");
      }
      const data = await res.json();
      if (data.status === "success") {
        setConversations(data.conversations);
        
        // Auto-select first conversation if none active and list has entries
        if (!activeConversationId && data.conversations.length > 0) {
          router.push(`/dashboard/chat?id=${data.conversations[0].id}`);
        }
      }
    } catch (err: any) {
      console.error("[ChatDashboardPage] Fetch failed:", err);
      setErrorMsg(err.message || "Failed to load chat history logs.");
    } finally {
      setLoading(false);
    }
  }, [activeConversationId, router]);

  React.useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const handleCreate = async () => {
    setIsCreating(true);
    setErrorMsg(null);
    try {
      const title = `Q&A Session - ${new Date().toLocaleDateString([], { month: "short", day: "numeric" })}`;
      const res = await fetch("/api/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });

      if (!res.ok) {
        throw new Error("Failed to create conversation");
      }

      const data = await res.json();
      if (data.status === "success" && data.conversation) {
        // Refetch and redirect to the newly created conversation
        setConversations(prev => [data.conversation, ...prev]);
        router.push(`/dashboard/chat?id=${data.conversation.id}`);
      }
    } catch (err: any) {
      alert(err.message || "Failed to open new conversation workspace");
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Delete this conversation history log?")) return;

    try {
      const res = await fetch(`/api/chat/conversations?id=${id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        throw new Error("Delete failed");
      }

      setConversations(prev => prev.filter(c => c.id !== id));
      
      // If we deleted the currently active conversation, redirect to others or empty
      if (activeConversationId === id) {
        const remaining = conversations.filter(c => c.id !== id);
        if (remaining.length > 0) {
          router.push(`/dashboard/chat?id=${remaining[0].id}`);
        } else {
          router.push("/dashboard/chat");
        }
      }
    } catch (err: any) {
      alert("Failed to delete conversation");
    }
  };

  if (loading && conversations.length === 0) {
    return (
      <div className="w-full flex flex-col items-center justify-center min-h-[400px] text-center space-y-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-xs text-muted-foreground animate-pulse">Syncing conversational AI workspace...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 px-4 py-6 text-left animate-in fade-in duration-300">
      
      {/* Header Block */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-4">
        <div className="space-y-1 w-full">
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Brain className="w-7 h-7 text-primary" />
              <span>AI Brain Chat Workspace</span>
            </div>
            <Button
              onClick={() => setShowHistoryMobile(!showHistoryMobile)}
              className="md:hidden bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-semibold text-xs py-1 px-3 rounded-lg flex items-center gap-1.5 h-8 select-none"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{showHistoryMobile ? "Close History" : "Chat History"}</span>
            </Button>
          </h1>
          <p className="text-xs text-muted-foreground/80 max-w-2xl leading-relaxed">
            Retrieve facts, decisions, commitments, and visual insights across all completed meetings in your organization.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
        {/* Sidebar: Conversation history */}
        <div className={cn("md:col-span-1 space-y-3", showHistoryMobile ? "block animate-in slide-in-from-top duration-200" : "hidden md:block")}>
          <Button
            onClick={handleCreate}
            disabled={isCreating}
            className="w-full h-9 bg-primary hover:bg-primary/95 text-primary-foreground font-bold shadow flex items-center justify-center space-x-1.5"
          >
            {isCreating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>New Chat Session</span>
          </Button>

          <Card className="border border-border/60 bg-card/25 shadow-sm max-h-[calc(100vh-14rem)] overflow-y-auto">
            <CardContent className="p-2 space-y-1">
              <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/75 border-b border-border/10 mb-1 text-left">
                Conversations
              </div>

              {conversations.length === 0 ? (
                <div className="p-4 text-center text-4xs uppercase tracking-wider text-muted-foreground/50 font-bold">
                  No sessions
                </div>
              ) : (
                <div className="space-y-1 text-left">
                  {conversations.map((c) => {
                    const isActive = activeConversationId === c.id;
                    return (
                      <div
                        key={c.id}
                        onClick={() => router.push(`/dashboard/chat?id=${c.id}`)}
                        className={cn(
                          "group w-full flex items-center justify-between p-2.5 rounded-lg text-xs font-semibold cursor-pointer border border-transparent transition-all",
                          isActive
                            ? "bg-primary/10 border-primary/25 text-primary"
                            : "hover:bg-secondary/50 hover:text-foreground text-muted-foreground/90"
                        )}
                      >
                        <div className="flex items-center space-x-2 truncate">
                          <MessageSquare className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                          <span className="truncate pr-2">{c.title}</span>
                        </div>

                        <button
                          onClick={(e) => handleDelete(c.id, e)}
                          className="opacity-0 group-hover:opacity-100 hover:text-destructive p-1 rounded transition-opacity shrink-0"
                          title="Delete Session"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right side: Chat Window Workspace */}
        <div className="md:col-span-3">
          {activeConversationId ? (
            <ChatWindow 
              conversationId={activeConversationId} 
              key={activeConversationId}
            />
          ) : (
            <div className="flex flex-col items-center justify-center min-h-[400px] border border-dashed border-border bg-card/10 rounded-xl p-6 text-center text-muted-foreground/60">
              <Sparkles className="w-10 h-10 mb-2.5 text-primary/35 stroke-1 animate-pulse" />
              <span className="text-xs font-bold text-foreground/80">No Chat Session Selected</span>
              <p className="text-[10px] mt-1 max-w-[280px] leading-relaxed">
                Click "New Chat Session" above to start a query dialog with BOLMEET's organizational memory.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ChatDashboardPage() {
  return (
    <React.Suspense fallback={
      <div className="w-full flex flex-col items-center justify-center min-h-[400px] text-center space-y-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-xs text-muted-foreground animate-pulse">Syncing conversational AI workspace...</p>
      </div>
    }>
      <ChatDashboardContent />
    </React.Suspense>
  );
}
