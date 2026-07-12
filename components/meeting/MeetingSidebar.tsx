import * as React from "react";
import { Users, MessageSquare, Sparkles, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";
import { TranscriptSegment, TranscriptPanel } from "./TranscriptPanel";
import { VisualContextItem, VisualContextPanel } from "./VisualContextPanel";

interface SidebarParticipant {
  id: string;
  name: string;
  role: "HOST" | "MEMBER" | "GUEST";
}

interface MeetingSidebarProps {
  participants: SidebarParticipant[];
  transcripts?: TranscriptSegment[];
  visuals?: VisualContextItem[];
  aiStatus?: "idle" | "listening" | "processing" | "completed";
  setAiStatus?: (status: "idle" | "listening" | "processing" | "completed") => void;
  isSimulating?: boolean;
  onToggleSimulation?: () => void;
}

export function MeetingSidebar({
  participants,
  transcripts = [],
  visuals = [],
  aiStatus: externalAiStatus,
  setAiStatus: externalSetAiStatus,
  isSimulating = false,
  onToggleSimulation = () => {},
}: MeetingSidebarProps) {
  const [activeTab, setActiveTab] = React.useState<"participants" | "chat" | "ai" | "visuals">("participants");
  const [localAiStatus, localSetAiStatus] = React.useState<"idle" | "listening" | "processing" | "completed">("listening");

  const aiStatus = externalAiStatus ?? localAiStatus;
  const setAiStatus = externalSetAiStatus ?? localSetAiStatus;

  const hosts = participants.filter((p) => p.role === "HOST");
  const members = participants.filter((p) => p.role === "MEMBER");
  const guests = participants.filter((p) => p.role === "GUEST");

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
      {/* Sidebar Tabs */}
      <div className="grid grid-cols-4 border-b border-border h-12 shrink-0">
        <button
          onClick={() => setActiveTab("participants")}
          className={cn(
            "flex items-center justify-center text-[10px] font-semibold border-b-2 transition-colors",
            activeTab === "participants"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <Users className="w-3.5 h-3.5 mr-1" />
          <span>People</span>
        </button>
        <button
          onClick={() => setActiveTab("chat")}
          className={cn(
            "flex items-center justify-center text-[10px] font-semibold border-b-2 transition-colors",
            activeTab === "chat"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <MessageSquare className="w-3.5 h-3.5 mr-1" />
          <span>Chat</span>
        </button>
        <button
          onClick={() => setActiveTab("ai")}
          className={cn(
            "flex items-center justify-center text-[10px] font-semibold border-b-2 transition-colors",
            activeTab === "ai"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <Sparkles className="w-3.5 h-3.5 mr-1" />
          <span>AI</span>
        </button>
        <button
          onClick={() => setActiveTab("visuals")}
          className={cn(
            "flex items-center justify-center text-[10px] font-semibold border-b-2 transition-colors",
            activeTab === "visuals"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          <Monitor className="w-3.5 h-3.5 mr-1" />
          <span>Visuals</span>
        </button>
      </div>

      {/* Panel Content */}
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
          <div className="h-full flex flex-col justify-between animate-in fade-in duration-100">
            <div className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest pb-1 border-b border-border">
              Live Meeting Chat
            </div>
            
            <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
              <MessageSquare className="w-8 h-8 text-muted-foreground/30 mb-2" />
              <div className="text-xs font-semibold text-muted-foreground">No messages yet</div>
              <p className="text-4xs text-muted-foreground/50 mt-1 leading-relaxed max-w-xs text-center">
                Real-time chat is disabled during this setup phase.
              </p>
            </div>
            
            <div className="border-t border-border pt-3">
              <input
                type="text"
                disabled
                placeholder="Chat is a placeholder only..."
                className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2 text-xs text-muted-foreground/65 cursor-not-allowed"
              />
            </div>
          </div>
        )}

        {activeTab === "ai" && (
          <div className="h-full animate-in fade-in duration-100">
            <TranscriptPanel
              transcripts={transcripts}
              aiStatus={aiStatus}
              setAiStatus={setAiStatus}
              isSimulating={isSimulating}
              onToggleSimulation={onToggleSimulation}
            />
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
