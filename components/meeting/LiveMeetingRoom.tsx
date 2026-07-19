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
import { captureVideoFrameToBlob } from "@/services/realtime/screenshot-capture";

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

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      setIsSidebarVisible(window.innerWidth >= 1024);
    }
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
              <ParticipantGrid participants={participants} hasScreenShare={true} />
            </div>
          ) : (
            <ParticipantGrid participants={participants} hasScreenShare={false} />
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

      {/* Control overlay */}
      <MeetingControls onLeave={onLeave} isHost={isHost} />
    </div>
  );
}
