"use client";

import * as React from "react";
import { Participant } from "livekit-client";
import { ParticipantTile } from "./ParticipantTile";
import { cn } from "@/lib/utils";

interface ParticipantGridProps {
  participants: Participant[];
  hasScreenShare?: boolean;
  raisedHands?: Record<string, boolean>;
  spotlightParticipantId?: string | null;
}

export function ParticipantGrid({ 
  participants, 
  hasScreenShare = false,
  raisedHands = {},
  spotlightParticipantId = null
}: ParticipantGridProps) {
  // 1. Resolve spotlight focus if active and not screen sharing
  const spotlightedParticipant = spotlightParticipantId
    ? participants.find((p) => p.identity === spotlightParticipantId)
    : null;

  if (spotlightedParticipant && !hasScreenShare) {
    const otherParticipants = participants.filter((p) => p.identity !== spotlightParticipantId);

    return (
      <div className="flex-1 flex flex-col md:flex-row min-h-0 min-w-0 p-4 gap-4 bg-background/50">
        {/* Spotlighted Primary Frame */}
        <div className="flex-1 min-h-0 min-w-0 relative aspect-video md:aspect-auto">
          <ParticipantTile 
            participant={spotlightedParticipant} 
            isLocal={spotlightedParticipant.isLocal}
            isHandRaised={!!raisedHands[spotlightedParticipant.identity]}
          />
        </div>

        {/* Other participants side row */}
        {otherParticipants.length > 0 && (
          <div className="w-full md:w-60 shrink-0 flex md:flex-col overflow-x-auto md:overflow-y-auto md:overflow-x-hidden p-1 gap-3 max-h-[140px] md:max-h-none select-none">
            {otherParticipants.map((p) => (
              <div key={p.sid} className="w-40 md:w-full relative aspect-[14/10] shrink-0">
                <ParticipantTile 
                  participant={p} 
                  isLocal={p.isLocal} 
                  isHandRaised={!!raisedHands[p.identity]}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 2. If a screen share is active, we arrange participants in a vertical row of smaller boxes
  if (hasScreenShare) {
    return (
      <div className="w-56 shrink-0 border-l border-border bg-card flex flex-col p-3 space-y-3 overflow-y-auto h-full text-left select-none">
        <div className="text-4xs font-bold text-muted-foreground uppercase tracking-widest mb-1">
          Active Members ({participants.length})
        </div>
        <div className="flex flex-col gap-3">
          {participants.map((p) => (
            <div key={p.sid} className="w-full relative aspect-[14/10] shrink-0">
              <ParticipantTile 
                participant={p} 
                isLocal={p.isLocal} 
                isHandRaised={!!raisedHands[p.identity]}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 3. General layout based on number of participants
  const count = participants.length;
  const gridClasses = cn(
    "grid gap-4 w-full h-full p-4 items-center justify-center auto-rows-fr",
    count === 1 
      ? "grid-cols-1 max-w-2xl mx-auto" 
      : count === 2 
      ? "grid-cols-1 sm:grid-cols-2 max-w-4xl mx-auto" 
      : count <= 4 
      ? "grid-cols-2 max-w-5xl mx-auto" 
      : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
  );

  return (
    <div className="flex-1 flex items-center justify-center overflow-y-auto min-h-0 bg-background/50">
      <div className={gridClasses}>
        {participants.map((p) => (
          <ParticipantTile 
            key={p.sid} 
            participant={p} 
            isLocal={p.isLocal} 
            isHandRaised={!!raisedHands[p.identity]}
          />
        ))}
      </div>
    </div>
  );
}
