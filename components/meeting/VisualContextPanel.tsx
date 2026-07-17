"use client";

import * as React from "react";
import { Monitor, Image as ImageIcon, Calendar, Tag, AlertCircle, ListCollapse, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

export interface VisualContextItem {
  id: string;
  meetingId: string;
  imageUrl: string;
  timestamp: string;
  description: string;
  topics: string[];
  importantElements?: string[];
  relatedDiscussion?: string;
  extractedText?: string;
}

interface VisualContextPanelProps {
  visuals: VisualContextItem[];
}

export function VisualContextPanel({ visuals }: VisualContextPanelProps) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  // Auto-select the latest visual context capture when it arrives
  React.useEffect(() => {
    if (visuals.length > 0 && !selectedId) {
      setSelectedId(visuals[visuals.length - 1].id);
    }
  }, [visuals, selectedId]);

  const activeVisual = React.useMemo(() => {
    return visuals.find((v) => v.id === selectedId) || visuals[visuals.length - 1] || null;
  }, [visuals, selectedId]);

  const formatClockTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch {
      return "00:00:00";
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden select-none text-left">
      {/* Header */}
      <div className="flex items-center space-x-2 border-b border-border pb-3 shrink-0">
        <Monitor className="w-4.5 h-4.5 text-primary" />
        <span className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest">
          Visual Insights
        </span>
        {visuals.length > 0 && (
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-4xs font-medium bg-emerald-950/15 border border-emerald-900/30 text-emerald-400">
            {visuals.length} Captured
          </span>
        )}
      </div>

      {visuals.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-muted-foreground/50">
          <ImageIcon className="w-8 h-8 mb-2 stroke-1" />
          <span className="text-xs font-semibold">No screen share context captured</span>
          <p className="text-4xs mt-1 max-w-[190px] leading-normal text-muted-foreground/60">
            Screenshots are automatically captured and analyzed every 45 seconds when a participant is sharing their screen.
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 space-y-4 mt-3">
          {/* 1. Horizontal Thumbnail Bar */}
          <div className="flex space-x-2.5 overflow-x-auto pb-2 shrink-0 border-b border-border/40 scrollbar-thin">
            {visuals.map((vis, idx) => (
              <button
                key={vis.id}
                onClick={() => setSelectedId(vis.id)}
                className={cn(
                  "relative aspect-video w-20 rounded-lg overflow-hidden border bg-black shrink-0 transition-all active:scale-95 duration-150",
                  activeVisual?.id === vis.id
                    ? "border-primary ring-2 ring-primary/20 scale-[1.02]"
                    : "border-border/60 opacity-60 hover:opacity-100"
                )}
              >
                <img
                  src={vis.imageUrl}
                  alt={`Slide ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-1 right-1 bg-black/75 px-1 py-0.2 rounded text-[7px] text-white font-mono">
                  #{idx + 1}
                </div>
              </button>
            ))}
          </div>

          {/* 2. Visual Context Details Viewer */}
          {activeVisual && (
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 min-h-0 animate-in fade-in duration-200">
              {/* Image Viewport */}
              <div className="relative aspect-video w-full rounded-xl border border-border overflow-hidden bg-zinc-950 group shadow-md">
                <img
                  src={activeVisual.imageUrl}
                  alt="Meeting Screen Share Frame"
                  className="w-full h-full object-contain"
                />
                <div className="absolute top-3 left-3 bg-black/60 backdrop-blur px-2.5 py-1 rounded-md text-[9px] text-foreground/80 font-semibold flex items-center border border-white/10">
                  <Calendar className="w-3 h-3 mr-1.5" />
                  {formatClockTime(activeVisual.timestamp)}
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <div className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest flex items-center">
                  <BookOpen className="w-3 h-3 mr-1 text-primary" />
                  AI Interpretation
                </div>
                <p className="text-xs leading-relaxed text-foreground/90 font-medium">
                  {activeVisual.description}
                </p>
              </div>

              {/* Topics tags */}
              {activeVisual.topics && activeVisual.topics.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest flex items-center">
                    <Tag className="w-3 h-3 mr-1 text-primary" />
                    Detected Topics
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeVisual.topics.map((t, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-950/15 border border-emerald-900/30 text-emerald-400"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Important Elements */}
              {activeVisual.importantElements && activeVisual.importantElements.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest flex items-center">
                    <ListCollapse className="w-3 h-3 mr-1 text-primary" />
                    Key Visual Elements
                  </div>
                  <ul className="text-xs text-muted-foreground space-y-1 pl-4 list-disc marker:text-primary">
                    {activeVisual.importantElements.map((el, i) => (
                      <li key={i}>{el}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Verbal link */}
              {activeVisual.relatedDiscussion && (
                <div className="space-y-1.5 border-t border-border/40 pt-3">
                  <div className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest flex items-center">
                    <AlertCircle className="w-3 h-3 mr-1 text-primary" />
                    Discussion Linkage
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground italic">
                    "{activeVisual.relatedDiscussion}"
                  </p>
                </div>
              )}

              {/* OCR Text */}
              {activeVisual.extractedText && (
                <div className="space-y-1.5 border-t border-border/40 pt-3">
                  <div className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest flex items-center">
                    <Monitor className="w-3 h-3 mr-1 text-primary" />
                    Extracted Text (OCR)
                  </div>
                  <p className="text-xs font-mono leading-relaxed bg-secondary/35 p-2.5 rounded text-muted-foreground break-words max-h-28 overflow-y-auto">
                    {activeVisual.extractedText}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
