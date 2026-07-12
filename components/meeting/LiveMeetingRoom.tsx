"use client";

import * as React from "react";
import { RoomEvent, Track } from "livekit-client";
import { 
  LiveKitRoom, 
  useRoomContext, 
  useParticipants, 
  useTracks,
  RoomAudioRenderer
} from "@livekit/components-react";
import { Loader2, Sparkles, AlertCircle, PhoneOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ParticipantGrid } from "./ParticipantGrid";
import { ScreenShareView } from "./ScreenShareView";
import { MeetingControls } from "./MeetingControls";
import { MeetingSidebar } from "./MeetingSidebar";
import { recordMeetingEventAction } from "@/features/meetings/actions";
import { TranscriptSegment } from "./TranscriptPanel";
import { VisualContextItem } from "./VisualContextPanel";

interface LiveMeetingRoomProps {
  meetingId: string;
  participantId?: string;
  guestName?: string;
  isHost?: boolean;
  onLeave: () => void;
  meetingTitle: string;
}

export function LiveMeetingRoom({
  meetingId,
  participantId,
  guestName,
  isHost = false,
  onLeave,
  meetingTitle,
}: LiveMeetingRoomProps) {
  const [token, setToken] = React.useState<string | null>(null);
  const [serverUrl, setServerUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isTokenLoading, setIsTokenLoading] = React.useState(true);

  // Retrieve token from route handler
  React.useEffect(() => {
    async function fetchToken() {
      setIsTokenLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/livekit/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ meetingId, participantId, guestName }),
        });

        if (!res.ok) {
          const payload = await res.json();
          throw new Error(payload.error || "Failed to fetch LiveKit token");
        }

        const data = await res.json();
        setToken(data.token);
        setServerUrl(data.serverUrl || process.env.NEXT_PUBLIC_LIVEKIT_URL || "wss://bolmeet-ai-yvptb1f0.livekit.cloud");
      } catch (err: any) {
        console.error(err);
        setError(err.message || "Failed to establish real-time session parameters.");
      } finally {
        setIsTokenLoading(false);
      }
    }

    fetchToken();
  }, [meetingId, participantId, guestName]);

  if (isTokenLoading) {
    return (
      <div className="h-screen bg-background text-foreground flex flex-col items-center justify-center font-sans">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <span className="text-xs text-muted-foreground mt-3">Configuring real-time media streams...</span>
      </div>
    );
  }

  if (error || !token || !serverUrl) {
    return (
      <div className="h-screen bg-background text-foreground flex flex-col items-center justify-center p-4 font-sans">
        <AlertCircle className="w-12 h-12 text-rose-500 mb-3" />
        <h2 className="text-lg font-bold text-foreground mb-1">Failed to Connect</h2>
        <p className="text-xs text-muted-foreground text-center max-w-sm mb-4">{error || "Could not retrieve access parameters."}</p>
        <Button onClick={onLeave} className="bg-secondary hover:bg-secondary/80 border border-border text-foreground/80">
          Back to Dashboard
        </Button>
      </div>
    );
  }

  return (
    <LiveKitRoom
      token={token}
      serverUrl={serverUrl}
      connect={true}
      audio={true}
      video={true}
      className="h-full flex flex-col overflow-hidden"
    >
      <RoomAudioRenderer />
      <LiveMeetingRoomContent 
        meetingId={meetingId}
        meetingTitle={meetingTitle}
        isHost={isHost}
        onLeave={onLeave}
        guestName={guestName}
        participantId={participantId}
      />
    </LiveKitRoom>
  );
}

interface LiveMeetingRoomContentProps {
  meetingId: string;
  meetingTitle: string;
  isHost: boolean;
  onLeave: () => void;
  guestName?: string;
  participantId?: string;
}

function LiveMeetingRoomContent({
  meetingId,
  meetingTitle,
  isHost,
  onLeave,
  guestName,
  participantId,
}: LiveMeetingRoomContentProps) {
  const room = useRoomContext();
  const participants = useParticipants();
  
  // Track screen share publication streams
  const screenShareTracks = useTracks([Track.Source.ScreenShare]);
  const hasScreenShare = screenShareTracks.length > 0;
  const activeScreenShare = screenShareTracks[0];

  // Transcription stream states
  const [transcripts, setTranscripts] = React.useState<TranscriptSegment[]>([]);
  const [visuals, setVisuals] = React.useState<VisualContextItem[]>([]);
  const [isSimulating, setIsSimulating] = React.useState(false);
  const [aiStatus, setAiStatus] = React.useState<"idle" | "listening" | "processing" | "completed">("listening");

  // Fetch existing transcripts and visuals history on join/load
  React.useEffect(() => {
    async function loadHistory() {
      try {
        const res = await fetch(`/api/meeting/history?meetingId=${meetingId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.transcripts) setTranscripts(data.transcripts);
          if (data.visuals) setVisuals(data.visuals);
        }
      } catch (err) {
        console.error("[LiveMeetingRoom] Failed to load meeting history: ", err);
      }
    }
    loadHistory();
  }, [meetingId]);

  const wsRef = React.useRef<WebSocket | null>(null);
  const audioContextRef = React.useRef<AudioContext | null>(null);
  const processorRef = React.useRef<ScriptProcessorNode | null>(null);
  const mediaStreamSourceRef = React.useRef<MediaStreamAudioSourceNode | null>(null);

  // Monitor microphone publications from LiveKit room context
  const micPublication = room?.localParticipant?.getTrackPublication(Track.Source.Microphone);
  const micTrack = micPublication?.track;
  const isMicEnabled = micPublication ? !micPublication.isMuted : false;

  // 1. WebSocket Client: Connect to server and parse incoming broadcasts
  React.useEffect(() => {
    if (!room) return;

    const participantName = room.localParticipant.name || guestName || "Participant";
    const wsUrl = `ws://127.0.0.1:3001?meetingId=${meetingId}&speakerName=${encodeURIComponent(participantName)}&simulate=${isSimulating}`;
    
    console.log("[LiveMeetingRoom] Connecting to transcription WebSocket: ", wsUrl);
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("[LiveMeetingRoom] Transcript WebSocket opened");
      setAiStatus("listening");
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === "TRANSCRIPT_RECEIVED") {
          setTranscripts((prev) => {
            if (prev.some((t) => t.id === payload.data.id)) return prev;
            return [...prev, payload.data];
          });
        } else if (payload.type === "VISUAL_CONTEXT_RECEIVED") {
          setVisuals((prev) => {
            if (prev.some((v) => v.id === payload.data.id)) return prev;
            return [...prev, payload.data];
          });
        }
      } catch (err) {
        console.error("[LiveMeetingRoom] Error parsing socket data: ", err);
      }
    };

    ws.onerror = (err) => {
      console.error("[LiveMeetingRoom] WebSocket encountered error: ", err);
    };

    ws.onclose = () => {
      console.log("[LiveMeetingRoom] Transcript WebSocket closed");
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [room, meetingId, guestName, isSimulating]);

  // 3. Screen Share Capture Loop (Phase 5)
  React.useEffect(() => {
    if (!hasScreenShare || !activeScreenShare) return;

    // Capture interval: default is 45 seconds (45000 ms)
    const CAPTURE_INTERVAL_MS = 45000;

    const captureFrame = async () => {
      try {
        const video = document.querySelector('.bg-black\\/40 video') as HTMLVideoElement;
        if (!video) {
          console.warn("[LiveMeetingRoom] Screen share video element not found in DOM yet");
          return;
        }

        if (video.videoWidth === 0 || video.videoHeight === 0) {
          console.warn("[LiveMeetingRoom] Video dimensions are 0, skipping capture");
          return;
        }

        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(async (blob) => {
          if (!blob) return;

          console.log("[LiveMeetingRoom] Screen share frame captured, uploading...");

          const formData = new FormData();
          formData.append("meetingId", meetingId);
          
          const recentText = transcripts
            .slice(-10)
            .map((t) => `${t.speakerName}: ${t.content}`)
            .join("\n");
          formData.append("transcripts", recentText);
          formData.append("file", blob, "screenshot.jpg");

          const response = await fetch("/api/meeting/screenshot", {
            method: "POST",
            body: formData,
          });

          if (!response.ok) {
            console.error("[LiveMeetingRoom] Failed to upload screenshot:", await response.text());
            return;
          }

          const result = await response.json();
          if (result.success) {
            console.log("[LiveMeetingRoom] Screenshot uploaded and analyzed successfully:", result);
            
            // Broadcast to the WebSocket server so other participants receive it
            if (wsRef.current && wsRef.current.readyState === 1) { // 1 = OPEN
              wsRef.current.send(JSON.stringify({
                type: "VISUAL_CONTEXT_SUBMITTED",
                data: result.visualContext,
              }));
            }

            setVisuals((prev) => {
              if (prev.some((v) => v.id === result.visualContext.id)) return prev;
              return [...prev, result.visualContext];
            });
          }
        }, "image/jpeg", 0.85);
      } catch (err) {
        console.error("[LiveMeetingRoom] Error capturing screen share frame:", err);
      }
    };

    const initialTimeout = setTimeout(captureFrame, 5000);
    const interval = setInterval(captureFrame, CAPTURE_INTERVAL_MS);

    return () => {
      clearTimeout(initialTimeout);
      clearInterval(interval);
    };
  }, [hasScreenShare, activeScreenShare, meetingId, transcripts]);

  // 2. Local Mic Streaming: Web Audio node processing to capture and convert float32 to PCM
  React.useEffect(() => {
    const activeStream = (micTrack as any)?.mediaStream;

    if (!isSimulating && activeStream && isMicEnabled) {
      console.log("[LiveMeetingRoom] Starting browser local audio processing...");
      
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        const audioContext = new AudioContextClass({ sampleRate: 16000 });
        audioContextRef.current = audioContext;

        const mediaStreamSource = audioContext.createMediaStreamSource(activeStream);
        mediaStreamSourceRef.current = mediaStreamSource;

        // ScriptProcessorNode downsampling and chunk packing (4096 buffer size is safe and highly responsive)
        const processor = audioContext.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (e) => {
          const inputData = e.inputBuffer.getChannelData(0);
          const pcmBuffer = convertFloat32To16BitPCM(inputData);
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(pcmBuffer);
          }
        };

        mediaStreamSource.connect(processor);
        processor.connect(audioContext.destination);
      }
    }

    return () => {
      if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
      }
      if (mediaStreamSourceRef.current) {
        mediaStreamSourceRef.current.disconnect();
        mediaStreamSourceRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(console.error);
        audioContextRef.current = null;
      }
    };
  }, [micTrack, isMicEnabled, isSimulating]);

  // Toggle Simulation Handler
  const handleToggleSimulation = React.useCallback(() => {
    setIsSimulating((prev) => !prev);
    setTranscripts([]); // Clear previous transcripts on audio source change
  }, []);

  // Float32 to Int16 PCM downsampling helper function
  function convertFloat32To16BitPCM(input: Float32Array): ArrayBuffer {
    const buffer = new ArrayBuffer(input.length * 2);
    const view = new DataView(buffer);
    for (let i = 0; i < input.length; i++) {
      let s = Math.max(-1, Math.min(1, input[i]));
      view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
    return buffer;
  }

  // Audit logs: Listen to connection & track events, syncing them directly to DB
  React.useEffect(() => {
    if (!room) return;

    const onParticipantConnected = (participant: any) => {
      recordMeetingEventAction(meetingId, "PARTICIPANT_JOINED", {
        identity: participant.identity,
        name: participant.name,
      }).catch(console.error);
    };

    const onParticipantDisconnected = (participant: any) => {
      recordMeetingEventAction(meetingId, "PARTICIPANT_LEFT", {
        identity: participant.identity,
        name: participant.name,
      }).catch(console.error);
    };

    const onTrackPublished = (publication: any, participant: any) => {
      if (publication.source === Track.Source.ScreenShare) {
        recordMeetingEventAction(meetingId, "SCREEN_STARTED", {
          identity: participant.identity,
          name: participant.name,
          trackSid: publication.trackSid,
        }).catch(console.error);
      }
    };

    const onTrackUnpublished = (publication: any, participant: any) => {
      if (publication.source === Track.Source.ScreenShare) {
        recordMeetingEventAction(meetingId, "SCREEN_STOPPED", {
          identity: participant.identity,
          name: participant.name,
          trackSid: publication.trackSid,
        }).catch(console.error);
      }
    };

    room.on(RoomEvent.ParticipantConnected, onParticipantConnected);
    room.on(RoomEvent.ParticipantDisconnected, onParticipantDisconnected);
    room.on(RoomEvent.TrackPublished, onTrackPublished);
    room.on(RoomEvent.TrackUnpublished, onTrackUnpublished);

    return () => {
      room.off(RoomEvent.ParticipantConnected, onParticipantConnected);
      room.off(RoomEvent.ParticipantDisconnected, onParticipantDisconnected);
      room.off(RoomEvent.TrackPublished, onTrackPublished);
      room.off(RoomEvent.TrackUnpublished, onTrackUnpublished);
    };
  }, [room, meetingId]);

  // Map sidebar participants
  const sidebarParticipants = React.useMemo(() => {
    return participants.map((p) => {
      let role: "HOST" | "MEMBER" | "GUEST" = "MEMBER";
      if (p.identity.startsWith("user-")) {
        // If they created the meeting, they are HOST, else MEMBER
        role = p.isLocal && isHost ? "HOST" : "MEMBER";
      } else if (p.identity.startsWith("guest-")) {
        role = "GUEST";
      }
      return {
        id: p.sid,
        name: p.name || p.identity,
        role,
      };
    });
  }, [participants, isHost]);

  return (
    <div className="h-screen bg-background text-foreground flex flex-col overflow-hidden font-sans">
      {/* Top Bar Header */}
      <header className="h-14 border-b border-border bg-background flex items-center justify-between px-4 sm:px-6 z-10 select-none shrink-0">
        <div className="flex items-center space-x-3">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-gradient-to-br from-primary to-emerald-700 text-white font-bold text-xs">
            B
          </div>
          <div className="flex items-center space-x-2 text-left">
            <span className="font-semibold text-sm text-foreground/90">{meetingTitle}</span>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-3xs font-medium bg-emerald-950/15 border border-emerald-900/30 text-emerald-400">
              Active Call ({participants.length})
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-3xs text-muted-foreground/60">Room ID: {meetingId}</span>
        </div>
      </header>

      {/* Workspace Area: Grid + Sidebar */}
      <div className="flex-1 flex overflow-hidden relative min-h-0">
        {/* Core Media content viewport */}
        <div className="flex-1 flex min-h-0 min-w-0 relative">
          {hasScreenShare && activeScreenShare ? (
            <div className="flex-1 flex min-h-0 min-w-0 p-4 gap-4">
              <ScreenShareView 
                trackRef={activeScreenShare} 
                participantName={activeScreenShare.participant.name || "Participant"} 
              />
              <ParticipantGrid participants={participants} hasScreenShare={true} />
            </div>
          ) : (
            <ParticipantGrid participants={participants} hasScreenShare={false} />
          )}
        </div>

        {/* Sidebar Panel containing interactive AI panel */}
        <MeetingSidebar 
          participants={sidebarParticipants} 
          transcripts={transcripts}
          visuals={visuals}
          aiStatus={aiStatus}
          setAiStatus={setAiStatus}
          isSimulating={isSimulating}
          onToggleSimulation={handleToggleSimulation}
        />
      </div>

      {/* Control overlay */}
      <MeetingControls onLeave={onLeave} isHost={isHost} />
    </div>
  );
}
