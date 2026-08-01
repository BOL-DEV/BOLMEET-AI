"use client";

import * as React from "react";
import { useLocalParticipant } from "@livekit/components-react";
import { 
  Mic, 
  MicOff, 
  Video, 
  VideoOff, 
  Monitor, 
  PhoneOff,
  Smile,
  Hand,
  Crown,
  BarChart2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MeetingControlsProps {
  onLeave: () => void;
  isHost?: boolean;
  onSendEmoji?: (emoji: string) => void;
  isHandRaised?: boolean;
  onToggleHand?: () => void;
  spotlightEnabled?: boolean;
  onToggleSpotlight?: () => void;
  onCreatePoll?: (question: string, options: string[]) => void;
}

const EMOJIS = ["👍", "❤️", "😂", "😮", "🎉", "👏"];

export function MeetingControls({ 
  onLeave, 
  isHost = false, 
  onSendEmoji,
  isHandRaised = false,
  onToggleHand,
  spotlightEnabled = false,
  onToggleSpotlight,
  onCreatePoll
}: MeetingControlsProps) {
  const {
    isMicrophoneEnabled,
    isCameraEnabled,
    isScreenShareEnabled,
    localParticipant
  } = useLocalParticipant();

  const [showEmojiPicker, setShowEmojiPicker] = React.useState(false);
  const [showPollModal, setShowPollModal] = React.useState(false);
  
  // Poll creation form fields
  const [pollQuestion, setPollQuestion] = React.useState("");
  const [pollOptions, setPollOptions] = React.useState(["", ""]);

  const toggleMic = () => {
    localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
  };

  const toggleCamera = () => {
    localParticipant.setCameraEnabled(!isCameraEnabled);
  };

  const toggleScreenShare = () => {
    localParticipant.setScreenShareEnabled(!isScreenShareEnabled);
  };

  const handleAddPollOption = () => {
    if (pollOptions.length < 4) {
      setPollOptions([...pollOptions, ""]);
    }
  };

  const handleRemovePollOption = (index: number) => {
    if (pollOptions.length > 2) {
      setPollOptions(pollOptions.filter((_, idx) => idx !== index));
    }
  };

  const handlePollOptionChange = (index: number, val: string) => {
    const updated = [...pollOptions];
    updated[index] = val;
    setPollOptions(updated);
  };

  const handleLaunchPoll = () => {
    const trimmedOptions = pollOptions.map(o => o.trim()).filter(Boolean);
    if (!pollQuestion.trim() || trimmedOptions.length < 2) return;
    
    onCreatePoll?.(pollQuestion.trim(), trimmedOptions);
    
    // Clear form
    setPollQuestion("");
    setPollOptions(["", ""]);
    setShowPollModal(false);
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
      <div className="flex items-center space-x-3 mx-auto sm:mx-0 relative">
        {/* Microphone */}
        <Button
          variant={isMicrophoneEnabled ? "secondary" : "destructive"}
          size="icon"
          onClick={toggleMic}
          className="w-10 h-10 rounded-full active:scale-90 duration-100"
          title={isMicrophoneEnabled ? "Mute Microphone" : "Unmute Microphone"}
        >
          {isMicrophoneEnabled ? <Mic className="w-4.5 h-4.5" /> : <MicOff className="w-4.5 h-4.5 text-white" />}
        </Button>

        {/* Camera */}
        <Button
          variant={isCameraEnabled ? "secondary" : "destructive"}
          size="icon"
          onClick={toggleCamera}
          className="w-10 h-10 rounded-full active:scale-90 duration-100"
          title={isCameraEnabled ? "Turn Camera Off" : "Turn Camera On"}
        >
          {isCameraEnabled ? <Video className="w-4.5 h-4.5" /> : <VideoOff className="w-4.5 h-4.5 text-white" />}
        </Button>

        {/* Screen Share */}
        <Button
          variant={isScreenShareEnabled ? "default" : "secondary"}
          size="icon"
          onClick={toggleScreenShare}
          className="w-10 h-10 rounded-full active:scale-90 duration-100"
          title={isScreenShareEnabled ? "Stop Screen Share" : "Share Screen"}
        >
          <Monitor className="w-4.5 h-4.5" />
        </Button>

        {/* Hand Raise */}
        <Button
          variant={isHandRaised ? "default" : "secondary"}
          size="icon"
          onClick={onToggleHand}
          className={cn(
            "w-10 h-10 rounded-full active:scale-90 duration-100 border border-border/40",
            isHandRaised ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600" : ""
          )}
          title={isHandRaised ? "Lower Hand" : "Raise Hand"}
        >
          <Hand className="w-4.5 h-4.5" />
        </Button>

        {/* Spotlight Mode Toggle */}
        <Button
          variant={spotlightEnabled ? "default" : "secondary"}
          size="icon"
          onClick={onToggleSpotlight}
          className={cn(
            "w-10 h-10 rounded-full active:scale-90 duration-100 border border-border/40",
            spotlightEnabled ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700" : ""
          )}
          title={spotlightEnabled ? "Disable Speaker Spotlight" : "Enable Speaker Spotlight"}
        >
          <Crown className="w-4.5 h-4.5" />
        </Button>

        {/* Create Poll Button */}
        <Button
          variant="secondary"
          size="icon"
          onClick={() => setShowPollModal(true)}
          className="w-10 h-10 rounded-full active:scale-90 duration-100 border border-border/40"
          title="Create Live Poll"
        >
          <BarChart2 className="w-4.5 h-4.5" />
        </Button>

        {/* Emoji Reaction Button */}
        <div className="relative">
          <Button
            variant={showEmojiPicker ? "default" : "secondary"}
            size="icon"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className="w-10 h-10 rounded-full active:scale-90 duration-100 border border-border/40"
            title="Send Reaction"
          >
            <Smile className="w-4.5 h-4.5" />
          </Button>

          {showEmojiPicker && (
            <>
              {/* Overlay click backdrop to dismiss picker */}
              <div 
                className="fixed inset-0 z-40 bg-transparent" 
                onClick={() => setShowEmojiPicker(false)} 
              />
              {/* Emoji Picker Popover */}
              <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-50 bg-zinc-950/95 border border-zinc-800 p-2 rounded-xl flex items-center space-x-1.5 shadow-2xl animate-in slide-in-from-bottom-2 duration-150">
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => {
                      onSendEmoji?.(emoji);
                      setShowEmojiPicker(false);
                    }}
                    className="w-8 h-8 flex items-center justify-center text-lg hover:bg-zinc-900 active:scale-90 rounded-lg transition-all duration-105"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="h-6 w-px bg-border" />

        {/* Exit Button */}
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

      {/* Create Poll Modal Dialogue */}
      {showPollModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-zinc-950 border border-zinc-800 p-6 rounded-2xl max-w-md w-full mx-4 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-border/40 pb-3">
              <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                <BarChart2 className="w-4.5 h-4.5 text-primary" />
                Create New Live Poll
              </h3>
              <button 
                onClick={() => setShowPollModal(false)}
                className="text-zinc-500 hover:text-zinc-300 text-xs font-semibold"
              >
                Close
              </button>
            </div>
            
            <div className="space-y-3.5 pt-1">
              {/* Question */}
              <div className="flex flex-col space-y-1">
                <label className="text-4xs font-bold text-muted-foreground uppercase tracking-widest">Question</label>
                <input 
                  type="text" 
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="e.g. Should we approve the plan?"
                  className="bg-zinc-900 border border-zinc-800/80 rounded-lg p-2.5 text-xs text-zinc-200 focus:outline-none focus:border-primary"
                />
              </div>

              {/* Options */}
              <div className="flex flex-col space-y-2">
                <label className="text-4xs font-bold text-muted-foreground uppercase tracking-widest flex items-center justify-between">
                  <span>Options</span>
                  {pollOptions.length < 4 && (
                    <button 
                      onClick={handleAddPollOption}
                      className="text-primary hover:text-primary/80 font-bold text-5xs lowercase"
                    >
                      + Add Option
                    </button>
                  )}
                </label>
                
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input 
                      type="text" 
                      value={opt}
                      onChange={(e) => handlePollOptionChange(idx, e.target.value)}
                      placeholder={`Option ${idx + 1}`}
                      className="bg-zinc-900 border border-zinc-800/80 rounded-lg p-2.5 text-xs text-zinc-200 flex-1 focus:outline-none focus:border-primary"
                    />
                    {pollOptions.length > 2 && (
                      <button 
                        onClick={() => handleRemovePollOption(idx)}
                        className="text-rose-500 hover:text-rose-450 p-1.5"
                        title="Remove Option"
                      >
                        &times;
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 pt-3">
              <Button
                onClick={handleLaunchPoll}
                disabled={!pollQuestion.trim() || pollOptions.map(o => o.trim()).filter(Boolean).length < 2}
                className="flex-1 font-semibold rounded-lg text-xs"
              >
                Launch Poll
              </Button>
              <Button
                variant="secondary"
                onClick={() => setShowPollModal(false)}
                className="flex-1 font-semibold border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-850 rounded-lg text-xs"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
