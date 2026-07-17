"use client";

import * as React from "react";
import { Search, Sparkles, Volume2, Mic, CheckCircle2, Loader2, Play, Pause } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TranscriptSegment {
  id: string;
  speakerName: string;
  content: string;
  startTime: number;
  endTime: number;
  confidence: number;
  createdAt: string;
}

interface TranscriptPanelProps {
  transcripts: TranscriptSegment[];
  aiStatus: "idle" | "listening" | "processing" | "completed";
  setAiStatus: (status: "idle" | "listening" | "processing" | "completed") => void;
  isSimulating: boolean;
  onToggleSimulation: () => void;
  transcriptionError?: string | null;
}

export function TranscriptPanel({
  transcripts,
  aiStatus,
  setAiStatus,
  isSimulating,
  onToggleSimulation,
  transcriptionError = null,
}: TranscriptPanelProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  // Auto-scroll when new transcripts arrive
  React.useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [transcripts]);

  // Format start/end offsets in seconds into MM:SS format
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // Filter transcript segments matching query
  const filteredSegments = React.useMemo(() => {
    if (!searchQuery.trim()) return transcripts;
    const cleanQuery = searchQuery.toLowerCase();
    return transcripts.filter(
      (t) =>
        t.content.toLowerCase().includes(cleanQuery) ||
        t.speakerName.toLowerCase().includes(cleanQuery)
    );
  }, [transcripts, searchQuery]);

  // AI Status visual indicators mappings
  const getIndicatorStyles = () => {
    switch (aiStatus) {
      case "idle":
        return {
          dotClass: "w-2.5 h-2.5 rounded-full bg-zinc-500 border border-zinc-500/30",
          statusText: "Idle",
          desc: "AI Copilot is idle. Waiting for speakers...",
          animation: null,
        };
      case "listening":
        return {
          dotClass: "w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)] border border-emerald-400/30",
          statusText: "Listening",
          desc: "Capturing speech stream and indexing transcripts...",
          animation: (
            <div className="flex space-x-0.5 items-center justify-center">
              <span className="w-0.5 h-2.5 bg-emerald-400 rounded animate-bounce [animation-delay:-0.3s]" />
              <span className="w-0.5 h-4 bg-emerald-400 rounded animate-bounce [animation-delay:-0.15s]" />
              <span className="w-0.5 h-2 bg-emerald-400 rounded animate-bounce" />
            </div>
          ),
        };
      case "processing":
        return {
          dotClass: "w-3 h-3 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin bg-transparent",
          statusText: "Processing",
          desc: "Analyzing session dynamics, extracting tasks & decisions...",
          animation: <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin" />,
        };
      case "completed":
        return {
          dotClass: "w-2.5 h-2.5 rounded-full bg-primary shadow-[0_0_10px_rgba(16,185,129,0.7)] border border-emerald-500/50",
          statusText: "Completed",
          desc: "Analysis completed. Timelines and summaries saved.",
          animation: <CheckCircle2 className="w-3.5 h-3.5 text-primary" />,
        };
    }
  };

  const indicator = getIndicatorStyles();

  return (
    <div className="flex flex-col h-full overflow-hidden select-none text-left">
      {/* 1. Header with AI Intelligence Indicator */}
      <div className="flex items-center justify-between border-b border-border pb-3 shrink-0">
        <div className="flex items-center space-x-2">
          <Sparkles className="w-4.5 h-4.5 text-primary" />
          <span className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest">MeetingMind AI</span>
        </div>
        <div className="flex items-center space-x-2">
          {indicator.animation}
          <div className="flex items-center space-x-1.5 bg-secondary/60 backdrop-blur px-2.5 py-1 rounded-md border border-border/80">
            <span className={indicator.dotClass} />
            <span className="text-[10px] font-bold text-foreground/80 uppercase tracking-wider">
              {indicator.statusText}
            </span>
          </div>
        </div>
      </div>

      {/* Description */}
      <div className="text-[10px] text-muted-foreground/75 leading-relaxed bg-secondary/35 border border-border/40 p-2 rounded-lg mt-2.5 shrink-0">
        {indicator.desc}
      </div>

      {/* Deepgram Error Banner */}
      {transcriptionError && !isSimulating && (
        <div className="mt-2.5 p-3 rounded-lg border border-red-500/20 bg-red-500/10 text-red-200 text-3xs leading-relaxed shrink-0">
          <div className="font-bold flex items-center space-x-1.5 text-red-400 mb-1">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            <span>Deepgram API Key Issue</span>
          </div>
          <p className="text-[10px] text-red-300/90 leading-normal font-medium">
            {transcriptionError}
          </p>
          <div className="mt-2 flex items-center justify-between border-t border-red-500/10 pt-2 text-[9px] text-red-400/80">
            <span>Toggle <strong>Simulate Audio</strong> below to test.</span>
          </div>
        </div>
      )}

      {/* 2. Search & Filter Bar */}
      <div className="relative mt-3 shrink-0">
        <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted-foreground/60" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search transcripts..."
          className="w-full bg-secondary/40 border border-border rounded-lg pl-8.5 pr-3 py-1.5 text-xs text-foreground placeholder-muted-foreground/60 outline-none focus:border-primary/80 transition-all duration-200"
        />
      </div>

      {/* 3. Live Transcripts Scroller */}
      <div 
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto mt-4 pr-1 space-y-3.5 min-h-0 select-text"
      >
        {filteredSegments.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-muted-foreground/50">
            <Volume2 className="w-8 h-8 mb-2 stroke-1" />
            <span className="text-xs font-semibold">No audio transcripts recorded</span>
            <p className="text-4xs mt-1 max-w-[180px] text-center leading-normal">
              Speak or activate transcription simulation to capture conversations.
            </p>
          </div>
        ) : (
          filteredSegments.map((seg) => {
            const initials = seg.speakerName
              .split(" ")
              .map((n) => n.charAt(0))
              .join("")
              .substring(0, 2)
              .toUpperCase();

            return (
              <div 
                key={seg.id}
                className="group flex flex-col space-y-1 p-2 rounded-lg bg-secondary/20 hover:bg-secondary/40 border border-transparent hover:border-border/40 transition-all duration-200"
              >
                {/* Bubble Header */}
                <div className="flex items-center justify-between text-3xs font-medium">
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 rounded bg-primary/10 border border-primary/20 flex items-center justify-center text-[9px] text-primary font-bold">
                      {initials}
                    </div>
                    <span className="font-semibold text-foreground/80 truncate max-w-[120px]">{seg.speakerName}</span>
                  </div>
                  <span className="text-muted-foreground/50 font-mono text-[9px] bg-background/50 px-1 py-0.5 rounded">
                    {formatTime(seg.startTime)}
                  </span>
                </div>
                {/* Transcript text content */}
                <p className="text-xs leading-relaxed text-foreground/90 pl-6 break-words whitespace-pre-wrap select-text">
                  {seg.content}
                </p>
              </div>
            );
          })
        )}
      </div>

      {/* 4. Controls & Simulation toggles */}
      <div className="border-t border-border pt-3 mt-3 shrink-0 flex flex-col space-y-2">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-semibold text-muted-foreground/70">Audio Source</span>
          <button
            onClick={onToggleSimulation}
            className={cn(
              "px-2.5 py-1 rounded text-3xs font-bold uppercase tracking-wider border flex items-center space-x-1.5 transition-all duration-150",
              isSimulating
                ? "bg-emerald-950/20 border-emerald-900 text-emerald-400"
                : "bg-secondary border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {isSimulating ? (
              <>
                <Pause className="w-2.5 h-2.5 animate-pulse" />
                <span>Simulating</span>
              </>
            ) : (
              <>
                <Play className="w-2.5 h-2.5" />
                <span>Simulate Audio</span>
              </>
            )}
          </button>
        </div>

        {/* AI copilot manual tabs simulation */}
        <div className="grid grid-cols-4 gap-1.5 mt-1">
          {(["idle", "listening", "processing", "completed"] as const).map((status) => (
            <button
              key={status}
              onClick={() => setAiStatus(status)}
              className={cn(
                "py-1 rounded text-4xs font-bold uppercase border tracking-wider transition-all duration-150",
                aiStatus === status
                  ? "bg-primary border-primary text-primary-foreground shadow-sm"
                  : "bg-secondary border-border/50 text-muted-foreground/75 hover:text-foreground hover:bg-secondary/80"
              )}
            >
              {status}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
