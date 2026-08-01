"use client";

import * as React from "react";
import { Participant, Track } from "livekit-client";
import { 
  VideoTrack, 
  useParticipantInfo, 
  useTrackRefContext 
} from "@livekit/components-react";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

interface ParticipantTileProps {
  participant: Participant;
  isLocal?: boolean;
  isHandRaised?: boolean;
}

export function ParticipantTile({ participant, isLocal = false, isHandRaised = false }: ParticipantTileProps) {
  const { identity, name, metadata } = useParticipantInfo({ participant });
  const isSpeaking = participant.isSpeaking;

  const [isLocallyMuted, setIsLocallyMuted] = React.useState(false);

  // Apply volume settings and listen for new track subscriptions
  React.useEffect(() => {
    const applyVolume = () => {
      participant.audioTrackPublications.forEach((pub) => {
        if (pub.track && typeof (pub.track as any).setVolume === "function") {
          (pub.track as any).setVolume(isLocallyMuted ? 0.0 : 1.0);
        }
      });
    };

    applyVolume();

    participant.on("trackSubscribed", applyVolume);
    return () => {
      participant.off("trackSubscribed", applyVolume);
    };
  }, [participant, isLocallyMuted]);
  
  // Track camera and microphone publications
  const cameraPublication = participant.getTrackPublication(Track.Source.Camera);
  const microphonePublication = participant.getTrackPublication(Track.Source.Microphone);

  const isVideoOn = cameraPublication?.isSubscribed || cameraPublication?.track !== undefined;
  const isMuted = !microphonePublication || microphonePublication.isMuted;

  // Resolve user initials
  const displayName = name || identity || "User";
  const initials = displayName
    .split(" ")
    .map((n) => n.charAt(0))
    .join("")
    .substring(0, 2)
    .toUpperCase();

  // Find camera track reference to play video
  const cameraTrackRef = React.useMemo(() => {
    if (cameraPublication?.track) {
      return {
        participant,
        source: Track.Source.Camera,
        publication: cameraPublication,
      };
    }
    return null;
  }, [participant, cameraPublication]);

  return (
    <div
      className={cn(
        "relative rounded-xl overflow-hidden bg-card/65 border aspect-[16/10] flex flex-col justify-between p-4 transition-all duration-300 select-none group",
        isSpeaking && !isMuted
          ? "border-primary shadow-[0_0_15px_-3px_rgba(16,185,129,0.3)] scale-[1.01]" 
          : "border-border/60 hover:border-border"
      )}
    >
      {/* Top Header */}
      <div className="flex items-center justify-between w-full z-10">
        <span className={cn(
          "text-3xs font-semibold px-2 py-0.5 rounded border uppercase tracking-wider",
          isLocal 
            ? "bg-emerald-950/20 border-emerald-900/40 text-emerald-400"
            : "bg-secondary border-border text-muted-foreground"
        )}>
          {isLocal ? "You" : "Participant"}
        </span>
        
        <div className="flex items-center space-x-1.5">
          {isHandRaised && (
            <span className="p-1 px-1.5 rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/30 text-3xs font-bold animate-bounce flex items-center gap-1 select-none">
              <span>✋</span>
              <span className="hidden sm:inline">Hand Raised</span>
            </span>
          )}
          {isSpeaking && !isMuted && !isLocallyMuted && (
            <span className="p-1 rounded-md bg-emerald-950/20 text-emerald-400 animate-pulse">
              <Volume2 className="w-3.5 h-3.5" />
            </span>
          )}
          <span className={cn(
            "p-1 rounded-md bg-secondary/80 backdrop-blur",
            isMuted ? "text-rose-500" : "text-primary"
          )}>
            {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          </span>
          {!isLocal && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsLocallyMuted(!isLocallyMuted);
              }}
              className={cn(
                "p-1 rounded-md transition-all duration-150 backdrop-blur active:scale-90 border",
                isLocallyMuted
                  ? "bg-rose-950/40 border-rose-900/60 text-rose-400"
                  : "bg-secondary/80 border-border/40 text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
              title={isLocallyMuted ? "Unmute participant" : "Mute participant"}
            >
              {isLocallyMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Main Avatar / Video Area */}
      <div className="absolute inset-0 flex items-center justify-center bg-black/10">
        {isVideoOn && cameraTrackRef ? (
          <VideoTrack 
            trackRef={cameraTrackRef} 
            className="w-full h-full object-cover rounded-xl"
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-secondary border border-border/80 flex items-center justify-center text-xl font-bold text-muted-foreground shadow-md">
            {initials || "U"}
          </div>
        )}
      </div>

      {/* Footer Name Bar */}
      <div className="z-10 mt-auto flex items-center justify-between w-full">
        <div className="bg-background/70 backdrop-blur-md px-2.5 py-1 rounded-lg text-xs font-semibold text-foreground/90 max-w-[80%] truncate">
          {displayName}
        </div>
        <div className="text-3xs text-muted-foreground/60 font-medium bg-background/50 backdrop-blur px-1.5 py-0.5 rounded-md">
          {isVideoOn ? "HD Video" : "Audio Only"}
        </div>
      </div>
    </div>
  );
}
