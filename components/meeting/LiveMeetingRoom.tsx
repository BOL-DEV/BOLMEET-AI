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
import { Loader2, Sparkles, AlertCircle, PhoneOff, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ParticipantGrid } from "./ParticipantGrid";
import { ScreenShareView } from "./ScreenShareView";
import { MeetingControls } from "./MeetingControls";
import { MeetingSidebar } from "./MeetingSidebar";
import { recordMeetingEventAction } from "@/features/meetings/actions";
import { TranscriptSegment } from "./TranscriptPanel";
import { VisualContextItem } from "./VisualContextPanel";
import { captureVideoFrameToBlob } from "@/services/realtime/screenshot-capture";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface LiveMeetingRoomProps {
  meetingId: string;
  participantId?: string;
  guestName?: string;
  isHost?: boolean;
  onLeave: (endForEveryone?: boolean) => void;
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
        <Button onClick={() => onLeave(false)} className="bg-secondary hover:bg-secondary/80 border border-border text-foreground/80">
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
  onLeave: (endForEveryone?: boolean) => void;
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
  const [events, setEvents] = React.useState<any[]>([]);
  const [isSimulating, setIsSimulating] = React.useState(false);
  const [aiStatus, setAiStatus] = React.useState<"idle" | "listening" | "processing" | "completed">("listening");
  const [transcriptionError, setTranscriptionError] = React.useState<string | null>(null);
  const [isSidebarVisible, setIsSidebarVisible] = React.useState(true);
  const [chatMessages, setChatMessages] = React.useState<Array<{
    id: string;
    senderName: string;
    senderId: string;
    content: string;
    createdAt: string;
  }>>([]);

  // Reactions state
  const [reactions, setReactions] = React.useState<Array<{ id: string; emoji: string; senderName: string }>>([]);
  const [showEndCallModal, setShowEndCallModal] = React.useState(false);

  // Subtitles state
  const [activeSubtitle, setActiveSubtitle] = React.useState<{ speakerName: string; content: string } | null>(null);

  // Hand raise state
  const [raisedHands, setRaisedHands] = React.useState<Record<string, boolean>>({});

  // Spotlight state
  const [spotlightEnabled, setSpotlightEnabled] = React.useState(false);
  const [currentSpeakerId, setCurrentSpeakerId] = React.useState<string | null>(null);
  const [spotlightParticipantId, setSpotlightParticipantId] = React.useState<string | null>(null);

  // Poll state
  const [activePoll, setActivePoll] = React.useState<{
    id: string;
    question: string;
    options: string[];
    votes: Record<number, number>;
    hasVoted: boolean;
    votedOptionIndex?: number;
    creatorName: string;
  } | null>(null);

  const triggerEmojiReaction = React.useCallback((emoji: string, senderName: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    setReactions((prev) => [...prev, { id, emoji, senderName }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 3000);
  }, []);

  // Sync transcripts change to subtitles overlay
  React.useEffect(() => {
    if (transcripts.length > 0) {
      const lastSegment = transcripts[transcripts.length - 1];
      setActiveSubtitle({
        speakerName: lastSegment.speakerName,
        content: lastSegment.content,
      });

      const timer = setTimeout(() => {
        setActiveSubtitle(null);
      }, 4500);

      return () => clearTimeout(timer);
    }
  }, [transcripts]);

  // Monitor speaking states
  React.useEffect(() => {
    if (!spotlightEnabled) {
      setSpotlightParticipantId(null);
      return;
    }

    const speakingParticipant = participants.find(p => p.isSpeaking);
    if (speakingParticipant) {
      setCurrentSpeakerId(speakingParticipant.identity);
    } else {
      setCurrentSpeakerId(null);
    }
  }, [participants, spotlightEnabled]);

  // Handle 10-second speak duration check for spotlight trigger
  React.useEffect(() => {
    if (!spotlightEnabled || !currentSpeakerId) {
      if (!currentSpeakerId) {
        const releaseTimer = setTimeout(() => {
          setSpotlightParticipantId(null);
        }, 5000);
        return () => clearTimeout(releaseTimer);
      }
      return;
    }

    const timer = setTimeout(() => {
      setSpotlightParticipantId(currentSpeakerId);
    }, 10000); // 10s continuous speaking threshold

    return () => clearTimeout(timer);
  }, [currentSpeakerId, spotlightEnabled]);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      setIsSidebarVisible(window.innerWidth >= 1024);
    }
  }, []);

  // Screen Wake Lock API Effect to prevent background throttling
  React.useEffect(() => {
    let wakeLock: any = null;

    const requestWakeLock = async () => {
      if (typeof window === "undefined" || !("wakeLock" in navigator)) return;
      try {
        wakeLock = await (navigator as any).wakeLock.request("screen");
        console.log("[LiveMeetingRoom] Screen Wake Lock acquired successfully");
      } catch (err: any) {
        console.warn("[LiveMeetingRoom] Screen Wake Lock failed:", err.message);
      }
    };

    requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        requestWakeLock();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (wakeLock) {
        wakeLock.release().then(() => {
          console.log("[LiveMeetingRoom] Screen Wake Lock released");
        }).catch(console.error);
      }
    };
  }, []);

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

        // Load Live AI events history
        const evRes = await fetch(`/api/meeting/events?meetingId=${meetingId}`);
        if (evRes.ok) {
          const evData = await evRes.json();
          if (evData.status === "success") setEvents(evData.events);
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

  // 1. Establish direct WebSocket connection to Deepgram
  React.useEffect(() => {
    if (!room || isSimulating) return;

    let ws: WebSocket | null = null;
    let isClosed = false;

    async function startDeepgram() {
      try {
        console.log("[LiveMeetingRoom] Fetching ephemeral Deepgram key...");
        setTranscriptionError(null);
        const tokenRes = await fetch("/api/deepgram/token");
        if (!tokenRes.ok) {
          let errMsg = "Failed to fetch Deepgram token";
          try {
            const errData = await tokenRes.json();
            if (errData.error) {
              errMsg = errData.error;
            }
          } catch (_) {}
          throw new Error(errMsg);
        }
        const tokenData = await tokenRes.json();
        const tempKey = tokenData.key;

        if (isClosed) return;

        const wsUrl = "wss://api.deepgram.com/v1/listen?model=nova-2&encoding=linear16&sample_rate=16000&channels=1&interim_results=false&punctuate=true&smart_format=true";
        console.log("[LiveMeetingRoom] Opening direct socket to Deepgram Cloud...");
        ws = new WebSocket(wsUrl, ["token", tempKey]);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log("[LiveMeetingRoom] Direct Deepgram WebSocket opened");
          setAiStatus("listening");
          setTranscriptionError(null);
        };

        ws.onmessage = async (event) => {
          try {
            const response = JSON.parse(event.data);
            const transcriptText = response.channel?.alternatives?.[0]?.transcript || "";
            const confidence = response.channel?.alternatives?.[0]?.confidence || 0;

            if (transcriptText.trim() && response.is_final) {
              const startTime = response.start || 0;
              const duration = response.duration || 0;
              const endTime = startTime + duration;
              const participantName = room.localParticipant.name || guestName || "Participant";

              console.log(`[Deepgram Live] Speech finalized: "${transcriptText}"`);

              // 1. Save to DB via Next.js Serverless Route
              const saveRes = await fetch("/api/meeting/transcript", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  meetingId,
                  speakerName: participantName,
                  content: transcriptText,
                  startTime,
                  endTime,
                  confidence,
                }),
              });

              if (!saveRes.ok) {
                console.error("[LiveMeetingRoom] Failed to save transcript:", await saveRes.text());
                return;
              }

              const result = await saveRes.json();
              const savedSegment = result.data;
              const newEvents = result.newEvents || [];

              // 2. Render locally
              setTranscripts((prev) => {
                if (prev.some((t) => t.id === savedSegment.id)) return prev;
                return [...prev, savedSegment];
              });

              // 3. Broadcast to peers in the room via LiveKit WebRTC Data Channel
              const payload = JSON.stringify({
                type: "TRANSCRIPT_RECEIVED",
                data: savedSegment,
              });
              const encoder = new TextEncoder();
              await room.localParticipant.publishData(encoder.encode(payload), { reliable: true });

              // 4. Append and broadcast new live AI events if any
              if (newEvents.length > 0) {
                setEvents((prev) => {
                  const filtered = newEvents.filter((ne: any) => !prev.some((pe) => pe.id === ne.id));
                  return [...prev, ...filtered];
                });

                const evPayload = JSON.stringify({
                  type: "AI_EVENT_RECEIVED",
                  data: newEvents,
                });
                await room.localParticipant.publishData(encoder.encode(evPayload), { reliable: true });
              }
            }
          } catch (err) {
            console.error("[LiveMeetingRoom] Error processing Deepgram message:", err);
          }
        };

        ws.onerror = (err) => {
          console.error("[LiveMeetingRoom] Direct Deepgram WebSocket error:", err);
        };

        ws.onclose = () => {
          console.log("[LiveMeetingRoom] Direct Deepgram WebSocket closed");
          if (!isClosed) {
            setTimeout(startDeepgram, 3000);
          }
        };

      } catch (err: any) {
        console.error("[LiveMeetingRoom] Direct Deepgram initialization failed:", err);
        setTranscriptionError(err.message || "Failed to initialize Deepgram client");
        if (!isClosed) {
          setTimeout(startDeepgram, 5000);
        }
      }
    }

    startDeepgram();

    return () => {
      isClosed = true;
      if (ws) {
        ws.close();
      }
      wsRef.current = null;
    };
  }, [room, meetingId, guestName, isSimulating]);

  // 1.1 Livekit WebRTC Data Channel Subscription Listener
  React.useEffect(() => {
    if (!room) return;

    const onDataReceived = (payload: Uint8Array, participant: any) => {
      const decoder = new TextDecoder();
      const text = decoder.decode(payload);
      try {
        const parsed = JSON.parse(text);
        if (parsed.type === "TRANSCRIPT_RECEIVED") {
          setTranscripts((prev) => {
            if (prev.some((t) => t.id === parsed.data.id)) return prev;
            return [...prev, parsed.data];
          });
        } else if (parsed.type === "VISUAL_CONTEXT_RECEIVED") {
          setVisuals((prev) => {
            if (prev.some((v) => v.id === parsed.data.id)) return prev;
            return [...prev, parsed.data];
          });
        } else if (parsed.type === "AI_EVENT_RECEIVED") {
          setEvents((prev) => {
            const filtered = parsed.data.filter((e: any) => !prev.some((exist) => exist.id === e.id));
            return [...prev, ...filtered];
          });
        } else if (parsed.type === "CHAT_MESSAGE_RECEIVED") {
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === parsed.data.id)) return prev;
            return [...prev, parsed.data];
          });
        } else if (parsed.type === "EMOJI_REACTION") {
          triggerEmojiReaction(parsed.data.emoji, parsed.data.senderName);
        } else if (parsed.type === "MEETING_ENDED_FOR_ALL") {
          toast.info("The host has ended this meeting for everyone.");
          onLeave(true);
        } else if (parsed.type === "HAND_RAISE") {
          const { identity, isRaised, senderName } = parsed.data;
          setRaisedHands((prev) => ({
            ...prev,
            [identity]: isRaised,
          }));
          if (isRaised) {
            toast.info(`${senderName} raised their hand ✋`, { duration: 4000 });
          }
        } else if (parsed.type === "POLL_CREATED") {
          setActivePoll({
            ...parsed.data,
            hasVoted: false,
          });
          toast.info(`New poll from ${parsed.data.creatorName}: "${parsed.data.question}"`, { duration: 6000 });
        } else if (parsed.type === "POLL_VOTED") {
          const { pollId, optionIndex, voterName } = parsed.data;
          setActivePoll((prev) => {
            if (!prev || prev.id !== pollId) return prev;
            const updatedVotes = { ...prev.votes };
            updatedVotes[optionIndex] = (updatedVotes[optionIndex] || 0) + 1;
            return {
              ...prev,
              votes: updatedVotes,
            };
          });
        }
      } catch (err) {
        console.error("[LiveMeetingRoom] Failed to parse room WebRTC data packet:", err);
      }
    };

    room.on(RoomEvent.DataReceived, onDataReceived);

    return () => {
      room.off(RoomEvent.DataReceived, onDataReceived);
    };
  }, [room]);

  // 1.2 Client-Side Simulation Loop
  React.useEffect(() => {
    if (!isSimulating || !room) return;

    const SIMULATION_SCRIPTS = [
      "Hello everyone! Welcome to the BOLMEET AI session. Let's align on today's objectives.",
      "I have synchronized our Prisma models and validated the PostgreSQL tables.",
      "Excellent! Does our video layout support responsive grid adjustments?",
      "Yes, if a member begins screen sharing, tiles automatically adapt into a vertical column.",
      "Perfect. Let's verify that the WebSocket proxy is forwarding raw audio chunks safely.",
      "I am tracking the database audit logs now to confirm transcript chunks are recorded.",
      "The real-time transcript broadcasting pipeline is fully functional.",
      "Great. Let's wrap up this part of the testing cycle. Speak to you all soon!"
    ];

    let scriptIndex = 0;
    const participantName = room.localParticipant.name || guestName || "Participant";

    const runSimulationStep = async () => {
      try {
        const text = SIMULATION_SCRIPTS[scriptIndex];
        scriptIndex = (scriptIndex + 1) % SIMULATION_SCRIPTS.length;

        console.log(`[Simulation] Saving and broadcasting: "${text}"`);

        const response = await fetch("/api/meeting/transcript", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            meetingId,
            speakerName: participantName,
            content: text,
            startTime: scriptIndex * 6,
            endTime: (scriptIndex + 1) * 6,
            confidence: 0.99,
          }),
        });

        if (response.ok) {
          const result = await response.json();
          const savedSegment = result.data;

          setTranscripts((prev) => {
            if (prev.some((t) => t.id === savedSegment.id)) return prev;
            return [...prev, savedSegment];
          });

          const payload = JSON.stringify({
            type: "TRANSCRIPT_RECEIVED",
            data: savedSegment,
          });
          const encoder = new TextEncoder();
          await room.localParticipant.publishData(encoder.encode(payload), { reliable: true });
        }
      } catch (err) {
        console.error("[LiveMeetingRoom] Simulation step failed:", err);
      }
    };

    setAiStatus("listening");
    const interval = setInterval(runSimulationStep, 6000);

    return () => {
      clearInterval(interval);
    };
  }, [isSimulating, room, meetingId, guestName]);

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

        const blob = await captureVideoFrameToBlob(video, 0.85);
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
          
          // Broadcast to all peers in the room using LiveKit Data Channel!
          const payload = JSON.stringify({
            type: "VISUAL_CONTEXT_RECEIVED",
            data: result.visualContext,
          });
          const encoder = new TextEncoder();
          room.localParticipant.publishData(encoder.encode(payload), { reliable: true })
            .catch((e) => console.error("[LiveMeetingRoom] Failed to broadcast visual context:", e));

          setVisuals((prev) => {
            if (prev.some((v) => v.id === result.visualContext.id)) return prev;
            return [...prev, result.visualContext];
          });
        }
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
          if (wsRef.current && wsRef.current.readyState === 1) { // 1 = OPEN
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

  const handleSendChatMessage = React.useCallback(async (content: string) => {
    if (!room) return;
    const msg = {
      id: `chat-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      senderName: room.localParticipant.name || guestName || "Participant",
      senderId: room.localParticipant.identity,
      content,
      createdAt: new Date().toISOString(),
    };
    setChatMessages((prev) => [...prev, msg]);

    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(JSON.stringify({
        type: "CHAT_MESSAGE_RECEIVED",
        data: msg,
      }));
      await room.localParticipant.publishData(data, { reliable: true });
    } catch (err) {
      console.error("[LiveMeetingRoom] Failed to publish chat message:", err);
    }
  }, [room, guestName]);

  const handleSendEmoji = React.useCallback(async (emoji: string) => {
    if (!room) return;
    const senderName = room.localParticipant.name || guestName || "Participant";
    triggerEmojiReaction(emoji, senderName);

    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(JSON.stringify({
        type: "EMOJI_REACTION",
        data: { emoji, senderName },
      }));
      await room.localParticipant.publishData(data, { reliable: true });
    } catch (err) {
      console.error("[LiveMeetingRoom] Failed to publish emoji reaction:", err);
    }
  }, [room, guestName, triggerEmojiReaction]);

  const handleHostLeave = React.useCallback(async (endForEveryone: boolean) => {
    if (!room) return;
    if (endForEveryone) {
      try {
        const encoder = new TextEncoder();
        const data = encoder.encode(JSON.stringify({
          type: "MEETING_ENDED_FOR_ALL",
        }));
        await room.localParticipant.publishData(data, { reliable: true });
      } catch (err) {
        console.error("[LiveMeetingRoom] Failed to broadcast meeting end event:", err);
      }
    }
    onLeave(endForEveryone);
  }, [room, onLeave]);

  const handleToggleHand = React.useCallback(async () => {
    if (!room) return;
    const identity = room.localParticipant.identity;
    const senderName = room.localParticipant.name || guestName || "Participant";
    const isCurrentlyRaised = !!raisedHands[identity];
    const nextState = !isCurrentlyRaised;

    setRaisedHands((prev) => ({
      ...prev,
      [identity]: nextState,
    }));

    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(JSON.stringify({
        type: "HAND_RAISE",
        data: { identity, isRaised: nextState, senderName },
      }));
      await room.localParticipant.publishData(data, { reliable: true });
    } catch (err) {
      console.error("[LiveMeetingRoom] Failed to publish hand raise state:", err);
    }
  }, [room, raisedHands, guestName]);

  const handleCreatePoll = React.useCallback(async (question: string, options: string[]) => {
    if (!room) return;
    const creatorName = room.localParticipant.name || guestName || "Participant";
    const id = `poll-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const votes: Record<number, number> = {};
    options.forEach((_, idx) => {
      votes[idx] = 0;
    });

    const newPoll = {
      id,
      question,
      options,
      votes,
      hasVoted: false,
      creatorName,
    };

    setActivePoll(newPoll);
    toast.success("Poll launched successfully!");

    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(JSON.stringify({
        type: "POLL_CREATED",
        data: newPoll,
      }));
      await room.localParticipant.publishData(data, { reliable: true });
    } catch (err) {
      console.error("[LiveMeetingRoom] Failed to publish launched poll:", err);
    }
  }, [room, guestName]);

  const handleVote = React.useCallback(async (optionIndex: number) => {
    if (!room || !activePoll) return;
    const voterName = room.localParticipant.name || guestName || "Participant";

    setActivePoll((prev) => {
      if (!prev) return null;
      const updatedVotes = { ...prev.votes };
      updatedVotes[optionIndex] = (updatedVotes[optionIndex] || 0) + 1;
      return {
        ...prev,
        hasVoted: true,
        votedOptionIndex: optionIndex,
        votes: updatedVotes,
      };
    });

    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(JSON.stringify({
        type: "POLL_VOTED",
        data: { pollId: activePoll.id, optionIndex, voterName },
      }));
      await room.localParticipant.publishData(data, { reliable: true });
    } catch (err) {
      console.error("[LiveMeetingRoom] Failed to publish poll vote:", err);
    }
  }, [room, activePoll, guestName]);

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

        <div className="flex items-center space-x-3 shrink-0">
          <span className="hidden sm:inline text-3xs text-muted-foreground/60 font-mono">Room ID: {meetingId}</span>
          <Button
            onClick={() => setIsSidebarVisible(!isSidebarVisible)}
            className="bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-300 font-semibold text-xs py-1 px-3 rounded-lg flex items-center gap-1.5 h-8 select-none"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isSidebarVisible ? "Hide AI Panel" : "Show AI Panel"}</span>
          </Button>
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
              <ParticipantGrid 
                participants={participants} 
                hasScreenShare={true} 
                raisedHands={raisedHands}
                spotlightParticipantId={spotlightParticipantId}
              />
            </div>
          ) : (
            <ParticipantGrid 
              participants={participants} 
              hasScreenShare={false} 
              raisedHands={raisedHands}
              spotlightParticipantId={spotlightParticipantId}
            />
          )}
        </div>

        {/* Mobile Sidebar overlay backdrop */}
        {isSidebarVisible && (
          <div 
            className="fixed inset-0 z-30 bg-black/60 lg:hidden"
            onClick={() => setIsSidebarVisible(false)}
          />
        )}

        {/* Sidebar Panel containing interactive AI panel */}
        {isSidebarVisible && (
          <div className="absolute lg:relative top-0 right-0 h-full lg:h-auto z-40 bg-zinc-950 lg:bg-transparent shadow-2xl lg:shadow-none animate-in slide-in-from-right duration-200">
            <MeetingSidebar 
              participants={sidebarParticipants} 
              transcripts={transcripts}
              visuals={visuals}
              events={events}
              aiStatus={aiStatus}
              setAiStatus={setAiStatus}
              isSimulating={isSimulating}
              onToggleSimulation={handleToggleSimulation}
              transcriptionError={transcriptionError}
              chatMessages={chatMessages}
              onSendChatMessage={handleSendChatMessage}
            />
          </div>
        )}
      </div>

      {/* Floating Reactions Overlay */}
      <style>{`
        @keyframes floatUp {
          0% { transform: translateY(0) scale(0.5); opacity: 0; }
          15% { opacity: 1; transform: translateY(-30px) scale(1.1); }
          85% { opacity: 1; }
          100% { transform: translateY(-220px) scale(0.8); opacity: 0; }
        }
        .floating-reaction {
          animation: floatUp 3.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
        }
      `}</style>

      <div className="absolute inset-0 pointer-events-none z-45 overflow-hidden">
        {reactions.map((r, idx) => (
          <div
            key={r.id}
            className="absolute bottom-24 floating-reaction flex items-center space-x-1.5 bg-zinc-950/95 border border-zinc-800 text-zinc-100 px-3.5 py-1.5 rounded-full shadow-lg"
            style={{
              left: `${15 + (idx * 12) % 65}%`,
            }}
          >
            <span className="text-base select-none">{r.emoji}</span>
            <span className="text-4xs text-zinc-400 font-semibold select-none truncate max-w-[80px]">{r.senderName}</span>
          </div>
        ))}
      </div>

      {/* Host End Call Modal */}
      {showEndCallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-zinc-950 border border-zinc-800 p-6 rounded-2xl max-w-sm w-full mx-4 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-zinc-100 flex items-center">
              <ShieldAlert className="w-5 h-5 text-rose-500 mr-2" />
              End Call Options
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              You are the host of this meeting. Would you like to keep the meeting active for others or terminate it now?
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <Button
                variant="destructive"
                className="w-full font-semibold rounded-lg text-xs animate-pulse-slow"
                onClick={() => {
                  setShowEndCallModal(false);
                  handleHostLeave(true);
                }}
              >
                End Call for Everyone
              </Button>
              <Button
                variant="secondary"
                className="w-full font-semibold border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-850 rounded-lg text-xs"
                onClick={() => {
                  setShowEndCallModal(false);
                  handleHostLeave(false);
                }}
              >
                Just Leave Call
              </Button>
              <Button
                variant="ghost"
                className="w-full text-zinc-500 hover:text-zinc-300 hover:bg-transparent rounded-lg text-xs"
                onClick={() => setShowEndCallModal(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Live Subtitles Overlay */}
      {activeSubtitle && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 z-30 bg-black/85 border border-zinc-800 text-zinc-100 px-4 py-2 rounded-xl max-w-lg text-center shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-150 pointer-events-none">
          <p className="text-4xs font-bold text-emerald-400 uppercase tracking-widest mb-0.5">{activeSubtitle.speakerName}</p>
          <p className="text-xs font-medium text-zinc-100 leading-relaxed">{activeSubtitle.content}</p>
        </div>
      )}

      {/* Live Poll floating card */}
      {activePoll && (
        <div className="absolute top-16 left-6 z-40 bg-zinc-950/95 border border-zinc-800 p-4 rounded-xl max-w-xs w-full shadow-2xl space-y-3.5 animate-in slide-in-from-left-2 duration-200 text-left">
          <div className="flex items-center justify-between border-b border-border/20 pb-2">
            <span className="text-4xs font-bold text-primary uppercase tracking-widest">Live Poll</span>
            <span className="text-5xs text-muted-foreground">Launched by {activePoll.creatorName}</span>
          </div>
          <p className="text-xs font-bold text-zinc-100 leading-snug">{activePoll.question}</p>
          
          <div className="space-y-2">
            {activePoll.options.map((option, idx) => {
              const totalVotes = Object.values(activePoll.votes).reduce((a, b) => a + b, 0);
              const optionVotes = activePoll.votes[idx] || 0;
              const pct = totalVotes > 0 ? Math.round((optionVotes / totalVotes) * 100) : 0;
              const isThisOptionVoted = activePoll.votedOptionIndex === idx;

              return (
                <div key={idx} className="relative overflow-hidden rounded-lg">
                  {activePoll.hasVoted ? (
                    <div className="w-full bg-zinc-900 border border-zinc-800/80 p-2 flex items-center justify-between overflow-hidden text-2xs">
                      {/* Progress bar background */}
                      <div 
                        className="absolute inset-y-0 left-0 bg-primary/10 transition-all duration-500" 
                        style={{ width: `${pct}%` }}
                      />
                      <span className={cn("relative z-10 font-medium truncate pr-2", isThisOptionVoted ? "text-primary" : "text-zinc-300")}>
                        {option} {isThisOptionVoted && "✓"}
                      </span>
                      <span className="relative z-10 font-bold text-zinc-400">
                        {pct}% ({optionVotes})
                      </span>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleVote(idx)}
                      className="w-full bg-zinc-900 border border-zinc-800/60 hover:bg-zinc-850 hover:border-zinc-700 rounded-lg p-2 text-left text-2xs text-zinc-300 transition-all font-semibold active:scale-98"
                    >
                      {option}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {activePoll.hasVoted && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-5xs text-muted-foreground">Total votes cast: {Object.values(activePoll.votes).reduce((a, b) => a + b, 0)}</span>
              <button 
                onClick={() => setActivePoll(null)}
                className="text-zinc-500 hover:text-zinc-300 font-semibold text-5xs"
              >
                Dismiss Poll
              </button>
            </div>
          )}
        </div>
      )}

      {/* Control overlay */}
      <MeetingControls 
        onLeave={() => {
          if (isHost) {
            setShowEndCallModal(true);
          } else {
            handleHostLeave(false);
          }
        }} 
        isHost={isHost}
        onSendEmoji={handleSendEmoji}
        isHandRaised={!!raisedHands[room?.localParticipant?.identity || ""]}
        onToggleHand={handleToggleHand}
        spotlightEnabled={spotlightEnabled}
        onToggleSpotlight={() => setSpotlightEnabled(!spotlightEnabled)}
        onCreatePoll={handleCreatePoll}
      />
    </div>
  );
}
