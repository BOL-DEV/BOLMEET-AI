"use client";

import * as React from "react";
import { useLocalParticipant } from "@livekit/components-react";
import { 
  Mic, 
  MicOff, 
  Video, 
  VideoOff, 
  Monitor, 
  PhoneOff 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MeetingControlsProps {
  onLeave: () => void;
  isHost?: boolean;
}

export function MeetingControls({ onLeave, isHost = false }: MeetingControlsProps) {
  const {
    isMicrophoneEnabled,
    isCameraEnabled,
    isScreenShareEnabled,
    localParticipant
  } = useLocalParticipant();

  const toggleMic = () => {
    localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
  };

  const toggleCamera = () => {
    localParticipant.setCameraEnabled(!isCameraEnabled);
  };

  const toggleScreenShare = () => {
    localParticipant.setScreenShareEnabled(!isScreenShareEnabled);
  };

  return (
    <div className="h-20 border-t border-border bg-card flex items-center justify-between px-6 z-10 shrink-0 select-none">
      {/* Information Panel */}
      <div className="hidden sm:flex flex-col text-left">
        <span className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest">Meeting Controls</span>
        <span className="text-2xs text-muted-foreground font-medium flex items-center">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-2 animate-pulse" />
          LiveKit Media: Connected
        </span>
      </div>

      {/* Control Actions */}
      <div className="flex items-center space-x-3.5 mx-auto sm:mx-0">
        <Button
          variant={isMicrophoneEnabled ? "secondary" : "destructive"}
          size="icon"
          onClick={toggleMic}
          className="w-10 h-10 rounded-full active:scale-90 duration-100"
          title={isMicrophoneEnabled ? "Mute Microphone" : "Unmute Microphone"}
        >
          {isMicrophoneEnabled ? <Mic className="w-4.5 h-4.5" /> : <MicOff className="w-4.5 h-4.5 text-white" />}
        </Button>

        <Button
          variant={isCameraEnabled ? "secondary" : "destructive"}
          size="icon"
          onClick={toggleCamera}
          className="w-10 h-10 rounded-full active:scale-90 duration-100"
          title={isCameraEnabled ? "Turn Camera Off" : "Turn Camera On"}
        >
          {isCameraEnabled ? <Video className="w-4.5 h-4.5" /> : <VideoOff className="w-4.5 h-4.5 text-white" />}
        </Button>

        <Button
          variant={isScreenShareEnabled ? "default" : "secondary"}
          size="icon"
          onClick={toggleScreenShare}
          className="w-10 h-10 rounded-full active:scale-90 duration-100"
          title={isScreenShareEnabled ? "Stop Screen Share" : "Share Screen"}
        >
          <Monitor className="w-4.5 h-4.5" />
        </Button>

        <div className="h-6 w-px bg-border" />

        <Button
          variant="destructive"
          onClick={onLeave}
          className="px-5 h-10 rounded-full font-semibold shadow-md active:scale-95 duration-100"
          title={isHost ? "End Meeting for All" : "Leave Meeting"}
        >
          <PhoneOff className="w-4.5 h-4.5 mr-2" />
          <span>{isHost ? "End Call" : "Leave"}</span>
        </Button>
      </div>

      {/* Spacing alignment */}
      <div className="hidden sm:block w-36" />
    </div>
  );
}
