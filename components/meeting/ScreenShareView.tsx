"use client";

import * as React from "react";
import { Track } from "livekit-client";
import { VideoTrack } from "@livekit/components-react";
import { Monitor } from "lucide-react";

interface ScreenShareViewProps {
  trackRef: any; // LiveKit track reference
  participantName: string;
}

export function ScreenShareView({ trackRef, participantName }: ScreenShareViewProps) {
  return (
    <div className="relative flex-1 bg-card rounded-xl border border-border overflow-hidden flex flex-col group select-none">
      {/* Focused Video Stream */}
      <div className="flex-1 w-full h-full relative flex items-center justify-center bg-black/40">
        <VideoTrack trackRef={trackRef} className="w-full h-full object-contain" />
        
        {/* Presenting indicator */}
        <div className="absolute top-4 left-4 z-10 bg-primary/95 text-primary-foreground text-3xs font-bold uppercase tracking-wider px-2.5 py-1 rounded shadow-md flex items-center">
          <Monitor className="w-3.5 h-3.5 mr-1.5 animate-pulse" />
          <span>{participantName} is presenting</span>
        </div>
      </div>
    </div>
  );
}
