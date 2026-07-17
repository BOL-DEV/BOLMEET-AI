"use client";

import * as React from "react";
import { 
  Sparkles, 
  Calendar, 
  User, 
  ChevronDown, 
  ChevronUp, 
  FileText 
} from "lucide-react";
import { cn } from "@/lib/utils";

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

interface SourceCardProps {
  source: Source;
}

export function SourceCard({ source }: SourceCardProps) {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const score = Math.round(source.similarity * 100);

  const getSourceColor = (type: string) => {
    switch (type) {
      case "SUMMARY":
        return "bg-sky-500/10 text-sky-400 border-sky-500/20";
      case "DECISION":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "TASK":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "TRANSCRIPT":
        return "bg-primary/10 text-primary border-primary/20";
      case "VISUAL_CONTEXT":
        return "bg-purple-500/10 text-purple-400 border-purple-500/20";
      default:
        return "bg-secondary text-muted-foreground border-border/50";
    }
  };

  return (
    <div 
      className={cn(
        "border border-border/45 rounded-lg bg-card/50 transition-all duration-200 overflow-hidden text-left cursor-pointer hover:border-border",
        isExpanded && "bg-card shadow-sm"
      )}
      onClick={() => setIsExpanded(!isExpanded)}
    >
      {/* Header bar */}
      <div className="p-3 flex items-center justify-between gap-2.5 select-none text-[10px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider", getSourceColor(source.sourceType))}>
            {source.sourceType}
          </span>
          <span className="font-semibold text-muted-foreground flex items-center gap-1 max-w-[140px] truncate">
            <Calendar className="w-3 h-3 text-muted-foreground/60" />
            {source.metadata.meetingTitle || "Meeting Log"}
          </span>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <div className="flex items-center gap-1 bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
            <Sparkles className="w-2.5 h-2.5 text-primary" />
            <span className="font-bold text-primary">{score}%</span>
          </div>

          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/50" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/50" />
          )}
        </div>
      </div>

      {/* Expanded view */}
      {isExpanded && (
        <div className="px-3 pb-3 pt-1 border-t border-border/10 space-y-2.5 animate-in slide-in-from-top-1 duration-150">
          <p className="text-xs text-foreground/85 leading-relaxed font-sans whitespace-pre-wrap select-text">
            {source.content}
          </p>

          {(source.metadata.timestamp || source.metadata.speaker) && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[9px] text-muted-foreground/80 font-mono">
              {source.metadata.timestamp && (
                <span className="bg-secondary/70 border border-border/30 px-1.5 py-0.5 rounded">
                  Time: {source.metadata.timestamp}
                </span>
              )}
              {source.metadata.speaker && (
                <span className="flex items-center gap-1 font-sans">
                  <User className="w-3 h-3 text-muted-foreground/60" />
                  Speaker: <span className="font-bold">{source.metadata.speaker}</span>
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
