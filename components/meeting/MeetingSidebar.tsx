"use client";

import * as React from "react";
import { 
  Users, 
  MessageSquare, 
  Sparkles, 
  Monitor, 
  FileText, 
  CheckCircle2, 
  Pin, 
  HelpCircle, 
  Star,
  Clock,
  Send
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TranscriptSegment, TranscriptPanel } from "./TranscriptPanel";
import { VisualContextItem, VisualContextPanel } from "./VisualContextPanel";

interface SidebarParticipant {
  id: string;
  name: string;
  role: "HOST" | "MEMBER" | "GUEST";
}

export interface ChatMessage {
  id: string;
  senderName: string;
  senderId: string;
  content: string;
  createdAt: string;
}

interface MeetingSidebarProps {
  participants: SidebarParticipant[];
  transcripts?: TranscriptSegment[];
  visuals?: VisualContextItem[];
  events?: any[];
  aiStatus?: "idle" | "listening" | "processing" | "completed";
  setAiStatus?: (status: "idle" | "listening" | "processing" | "completed") => void;
  isSimulating?: boolean;
  onToggleSimulation?: () => void;
  transcriptionError?: string | null;
  chatMessages?: ChatMessage[];
  onSendChatMessage?: (content: string) => void;
}

export function MeetingSidebar({
  participants,
  transcripts = [],
  visuals = [],
  events = [],
  aiStatus: externalAiStatus,
  setAiStatus: externalSetAiStatus,
  isSimulating = false,
  onToggleSimulation = () => {},
  transcriptionError = null,
  chatMessages = [],
  onSendChatMessage = () => {},
}: MeetingSidebarProps) {
  // 5-tab Sidebar control: participants, chat, transcripts, live-ai, visuals
  const [activeTab, setActiveTab] = React.useState<"participants" | "chat" | "transcripts" | "live-ai" | "visuals">("participants");
  const [localAiStatus, localSetAiStatus] = React.useState<"idle" | "listening" | "processing" | "completed">("listening");
  const [inputMessage, setInputMessage] = React.useState("");

  const aiStatus = externalAiStatus ?? localAiStatus;
  const setAiStatus = externalSetAiStatus ?? localSetAiStatus;

  const hosts = participants.filter((p) => p.role === "HOST");
  const members = participants.filter((p) => p.role === "MEMBER");
  const guests = participants.filter((p) => p.role === "GUEST");

  // Filter out system connection logs to show only AI detections on the copilot feed
  const liveAiEvents = React.useMemo(() => {
    return events
      .filter((e) => ["DECISION_DETECTED", "TASK_DETECTED", "IMPORTANT_POINT", "QUESTION"].includes(e.type))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [events]);

  const getIndicatorStyles = () => {
    switch (aiStatus) {
      case "idle":
        return {
          dotClass: "w-2.5 h-2.5 rounded-full bg-zinc-400 border border-zinc-400/40",
          statusText: "Idle",
          desc: "AI Copilot is idle. Waiting for speakers...",
          avatarClass: "bg-secondary border border-border text-muted-foreground"
        };
      case "listening":
        return {
          dotClass: "w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)] border border-emerald-400/30",
          statusText: "Listening",
          desc: "Capturing speech stream and indexing transcripts...",
          avatarClass: "bg-emerald-950/20 border border-emerald-800 text-emerald-400 animate-pulse-slow"
        };
      case "processing":
        return {
          dotClass: "w-3 h-3 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin bg-transparent",
          statusText: "Processing",
          desc: "Analyzing session dynamics, extracting tasks & decisions...",
          avatarClass: "bg-emerald-950/20 border border-emerald-800 text-emerald-400"
        };
      case "completed":
        return {
          dotClass: "w-2.5 h-2.5 rounded-full bg-primary shadow-[0_0_10px_rgba(16,185,129,0.7)] border border-emerald-500/50",
          statusText: "Completed",
          desc: "Analysis completed. Timelines and summaries saved.",
          avatarClass: "bg-primary text-primary-foreground border border-emerald-500/20 shadow-glow"
        };
    }
  };

  const indicator = getIndicatorStyles();

  return (
    <aside className="w-80 border-l border-border bg-card flex flex-col h-full shrink-0 select-none">
      {/* Sidebar Tabs (5-columns layout) */}
      <div className="grid grid-cols-5 border-b border-border h-12 shrink-0">
        <button
          onClick={() => setActiveTab("participants")}
          title="Participants"
          className={cn(
            "flex flex-col items-center justify-center text-[9px] font-bold border-b-2 transition-colors",
            activeTab === "participants"
              ? "border-primary text-primary bg-primary/5"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <Users className="w-4 h-4 mb-0.5" />
          <span>People</span>
        </button>

        <button
          onClick={() => setActiveTab("chat")}
          title="Meeting Chat"
          className={cn(
            "flex flex-col items-center justify-center text-[9px] font-bold border-b-2 transition-colors",
            activeTab === "chat"
              ? "border-primary text-primary bg-primary/5"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <MessageSquare className="w-4 h-4 mb-0.5" />
          <span>Chat</span>
        </button>

        <button
          onClick={() => setActiveTab("transcripts")}
          title="Meeting Transcripts"
          className={cn(
            "flex flex-col items-center justify-center text-[9px] font-bold border-b-2 transition-colors",
            activeTab === "transcripts"
              ? "border-primary text-primary bg-primary/5"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <FileText className="w-4 h-4 mb-0.5" />
          <span>Captions</span>
        </button>

        <button
          onClick={() => setActiveTab("live-ai")}
          title="Live AI copilot detection feed"
          className={cn(
            "flex flex-col items-center justify-center text-[9px] font-bold border-b-2 transition-colors",
            activeTab === "live-ai"
              ? "border-primary text-primary bg-primary/5"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <Sparkles className="w-4 h-4 mb-0.5 text-primary" />
          <span>Live AI</span>
        </button>

        <button
          onClick={() => setActiveTab("visuals")}
          title="Visual context screenshots feed"
          className={cn(
            "flex flex-col items-center justify-center text-[9px] font-bold border-b-2 transition-colors",
            activeTab === "visuals"
              ? "border-primary text-primary bg-primary/5"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <Monitor className="w-4 h-4 mb-0.5" />
          <span>Visuals</span>
        </button>
      </div>

      {/* Panel Content Scroll view */}
      <div className="flex-1 overflow-y-auto p-4 min-h-0 text-left">
        {activeTab === "participants" && (
          <div className="space-y-6 animate-in fade-in duration-100">
            {/* Host Section */}
            {hosts.length > 0 && (
              <div className="space-y-2">
                <div className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest pb-1 border-b border-border">
                  Host ({hosts.length})
                </div>
                <div className="space-y-1.5">
                  {hosts.map((h) => (
                    <div key={h.id} className="flex items-center space-x-2.5 py-1">
                      <div className="w-6 h-6 rounded-full bg-emerald-950/20 border border-emerald-900/40 flex items-center justify-center text-[10px] text-emerald-400 font-bold uppercase">
                        {h.name.charAt(0)}
                      </div>
                      <span className="text-xs font-medium text-foreground/80 truncate">{h.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Members Section */}
            {members.length > 0 && (
              <div className="space-y-2">
                <div className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest pb-1 border-b border-border">
                  Members ({members.length})
                </div>
                <div className="space-y-1.5">
                  {members.map((m) => (
                    <div key={m.id} className="flex items-center space-x-2.5 py-1">
                      <div className="w-6 h-6 rounded-full bg-emerald-950/20 border border-emerald-900/40 flex items-center justify-center text-[10px] text-emerald-400 font-bold uppercase">
                        {m.name.charAt(0)}
                      </div>
                      <span className="text-xs font-medium text-foreground/80 truncate">{m.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Guests Section */}
            {guests.length > 0 && (
              <div className="space-y-2">
                <div className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest pb-1 border-b border-border">
                  Guests ({guests.length})
                </div>
                <div className="space-y-1.5">
                  {guests.map((g) => (
                    <div key={g.id} className="flex items-center space-x-2.5 py-1">
                      <div className="w-6 h-6 rounded-full bg-amber-900/20 border border-amber-900/40 flex items-center justify-center text-[10px] text-amber-400 font-bold uppercase">
                        {g.name.charAt(0)}
                      </div>
                      <span className="text-xs font-medium text-foreground/80 truncate">{g.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "chat" && (
          <div className="h-full flex flex-col justify-between animate-in fade-in duration-100 min-h-0">
            <div className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest pb-1 border-b border-border shrink-0">
              Live Meeting Chat
            </div>
            
            {chatMessages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-4 min-h-0">
                <MessageSquare className="w-8 h-8 text-muted-foreground/20 mb-2" />
                <div className="text-xs font-semibold text-muted-foreground/80">No messages yet</div>
                <p className="text-4xs text-muted-foreground/45 mt-1 leading-relaxed max-w-xs text-center">
                  Type a message below to broadcast it to all room participants.
                </p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-1 min-h-0 text-left">
                {chatMessages.map((msg) => {
                  const time = new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                  return (
                    <div key={msg.id} className="flex gap-2 items-start text-xs select-text">
                      <div className="w-5.5 h-5.5 rounded-full bg-emerald-800 flex items-center justify-center text-[10px] text-white font-bold uppercase shrink-0">
                        {msg.senderName.charAt(0)}
                      </div>
                      <div className="space-y-0.5 max-w-[80%] min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-foreground/85 truncate max-w-[100px]">{msg.senderName}</span>
                          <span className="text-[9px] text-muted-foreground/50">{time}</span>
                        </div>
                        <div className="bg-secondary/40 border border-border/10 rounded-lg px-2.5 py-1.5 text-zinc-300 break-words leading-relaxed">
                          {msg.content}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                if (!inputMessage.trim()) return;
                onSendChatMessage(inputMessage.trim());
                setInputMessage("");
              }}
              className="border-t border-border pt-3 shrink-0 flex gap-1.5"
            >
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 bg-zinc-900 border border-border/80 focus:border-primary/50 focus:outline-none rounded-lg px-3 py-2 text-xs text-foreground placeholder-muted-foreground/60 transition-all"
              />
              <button
                type="submit"
                disabled={!inputMessage.trim()}
                className="p-2 rounded-lg bg-primary hover:bg-primary/95 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}

        {activeTab === "transcripts" && (
          <div className="h-full animate-in fade-in duration-100">
            <TranscriptPanel
              transcripts={transcripts}
              aiStatus={aiStatus}
              setAiStatus={setAiStatus}
              isSimulating={isSimulating}
              onToggleSimulation={onToggleSimulation}
              transcriptionError={transcriptionError}
            />
          </div>
        )}

        {/* Live AI Copilot event detection view */}
        {activeTab === "live-ai" && (
          <div className="h-full space-y-4 animate-in fade-in duration-100 flex flex-col min-h-0">
            <div className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest pb-1 border-b border-border flex items-center justify-between shrink-0">
              <span>Live AI Copilot Detections</span>
              <span className="flex items-center text-[10px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/25 px-1.5 py-0.5 rounded animate-pulse">
                Live Feed
              </span>
            </div>

            {liveAiEvents.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-4 text-muted-foreground/65">
                <Sparkles className="w-8 h-8 text-primary/30 mb-2 animate-pulse" />
                <div className="text-xs font-bold text-foreground/75">Waiting for live insights...</div>
                <p className="text-4xs mt-1 leading-relaxed max-w-xs text-center">
                  The AI processes captions dynamically. Say something like *"I decide to approve Ahmed's design"* or *"I will review this page by Friday"* to trigger live insights.
                </p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-3.5 pr-1.5 pb-2">
                {liveAiEvents.map((ev) => {
                  const score = ev.confidence ? Math.round(ev.confidence * 100) : 100;
                  
                  // Setup visual properties based on event type
                  let borderClass = "border-border/60 bg-card/45";
                  let icon = <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />;
                  let label = "Copilot Highlight";
                  let metaText = "";

                  if (ev.type === "DECISION_DETECTED") {
                    borderClass = "border-emerald-500/20 bg-emerald-500/5";
                    icon = <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
                    label = "Decision Concluded";
                  } else if (ev.type === "TASK_DETECTED") {
                    borderClass = "border-amber-500/20 bg-amber-500/5";
                    icon = <Pin className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
                    label = "Action item / Task";
                    metaText = ev.metadata?.details || "";
                  } else if (ev.type === "QUESTION") {
                    borderClass = "border-purple-500/20 bg-purple-500/5";
                    icon = <HelpCircle className="w-3.5 h-3.5 text-purple-400 shrink-0" />;
                    label = "Meeting Question";
                    if (ev.metadata?.speaker) metaText = `Asked by ${ev.metadata.speaker}`;
                  } else if (ev.type === "IMPORTANT_POINT") {
                    borderClass = "border-sky-500/20 bg-sky-500/5";
                    icon = <Star className="w-3.5 h-3.5 text-sky-400 shrink-0 animate-pulse" />;
                    label = "Dialogue Highlight";
                    if (ev.metadata?.speaker) metaText = `Shared by ${ev.metadata.speaker}`;
                  }

                  return (
                    <div 
                      key={ev.id} 
                      className={cn(
                        "p-3 rounded-lg border text-xs space-y-2 text-left transition-all duration-200 hover:shadow-sm",
                        borderClass
                      )}
                    >
                      {/* Badge Header Row */}
                      <div className="flex items-center justify-between gap-1.5 border-b border-border/10 pb-1.5">
                        <span className="font-bold tracking-wider text-[9px] uppercase text-foreground/80 flex items-center gap-1.5">
                          {icon}
                          {label}
                        </span>

                        <span className="text-[8px] font-mono font-semibold text-muted-foreground/60 flex items-center gap-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          {new Date(ev.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                        </span>
                      </div>

                      {/* Content statement */}
                      <p className="text-foreground/90 font-sans leading-relaxed break-words font-medium select-text">
                        {ev.content}
                      </p>

                      {/* Footer Metadata */}
                      {metaText && (
                        <div className="text-[9px] text-muted-foreground bg-secondary/35 border border-border/15 px-1.5 py-0.5 rounded leading-normal max-w-none break-words">
                          {metaText}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "visuals" && (
          <div className="h-full animate-in fade-in duration-100">
            <VisualContextPanel visuals={visuals} />
          </div>
        )}
      </div>
    </aside>
  );
}
