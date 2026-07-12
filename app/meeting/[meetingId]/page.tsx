"use client";

import * as React from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { Loader2, Sparkles, AlertCircle, Play, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LiveMeetingRoom as LiveKitMeetingRoom } from "@/components/meeting/LiveMeetingRoom";
import { 
  startMeetingAction, 
  leaveMeetingAction 
} from "@/features/meetings/actions";

interface ParticipantItem {
  id: string;
  name: string;
  role: "HOST" | "MEMBER" | "GUEST";
  isMuted: boolean;
  isVideoOff: boolean;
  isSpeaking?: boolean;
}

export default function LiveMeetingRoom() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const meetingId = params.meetingId as string;
  const guestName = searchParams.get("guestName") || "";
  const participantId = searchParams.get("participantId") || "";

  const { isLoaded, user, isSignedIn } = useUser();

  // Meeting metadata state
  const [meetingState, setMeetingState] = React.useState<{
    title: string;
    status: "UPCOMING" | "ACTIVE" | "COMPLETED";
    hostId: string;
  } | null>(null);

  const [isLoading, setIsLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  
  // Media controls (simulated track states)
  const [micActive, setMicActive] = React.useState(true);
  const [videoActive, setVideoActive] = React.useState(true);
  const [screenActive, setScreenActive] = React.useState(false);

  // List of participants inside the room
  const [participants, setParticipants] = React.useState<ParticipantItem[]>([]);

  // Fetch meeting state
  React.useEffect(() => {
    fetchMeetingDetails();
  }, [meetingId]);

  const fetchMeetingDetails = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      // Fetch details using a client API fetch or simulated actions response
      // For this phase, we make a fetch to our route helper or query DB
      const res = await fetch(`/api/meetings?id=${meetingId}`);
      if (res.ok) {
        const data = await res.json();
        setMeetingState({
          title: data.title,
          status: data.status,
          hostId: data.host?.clerkId || data.hostId,
        });

        // Initialize participants list
        const initialList: ParticipantItem[] = [
          {
            id: "host-user",
            name: data.host?.name || "Host User",
            role: "HOST",
            isMuted: false,
            isVideoOff: false,
            isSpeaking: false,
          }
        ];

        // If the current user is a guest, add them
        if (guestName) {
          initialList.push({
            id: participantId || "guest-user",
            name: guestName,
            role: "GUEST",
            isMuted: !micActive,
            isVideoOff: !videoActive,
            isSpeaking: false,
          });
        } else if (isSignedIn && user) {
          const isUserHost = user.id === data.host?.clerkId;
          if (!isUserHost) {
            initialList.push({
              id: participantId || "member-user",
              name: user.fullName || "Member User",
              role: "MEMBER",
              isMuted: !micActive,
              isVideoOff: !videoActive,
              isSpeaking: false,
            });
          }
        }

        setParticipants(initialList);

        // Auto start meeting room if requested by host
        const isUserHost = user && user.id === data.host?.clerkId;
        const shouldAutoStart = searchParams.get("autoStart") === "true";
        if (isUserHost && shouldAutoStart && data.status === "UPCOMING") {
          try {
            const updated = await startMeetingAction(meetingId);
            setMeetingState({
              title: data.title,
              status: updated.status,
              hostId: data.host?.clerkId || data.hostId,
            });
          } catch (autoStartErr) {
            console.error("Auto start meeting failed: ", autoStartErr);
          }
        }
      } else {
        setErrorMsg("Failed to resolve meeting details from server.");
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("Failed to connect to database endpoint.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartMeeting = async () => {
    if (!meetingState) return;
    setIsLoading(true);
    try {
      const updated = await startMeetingAction(meetingId);
      setMeetingState({
        ...meetingState,
        status: updated.status,
      });

    } catch (err: any) {
      alert(err.message || "Failed to start meeting.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLeaveMeeting = async () => {
    if (!participantId) {
      router.push(isSignedIn ? "/dashboard" : "/");
      return;
    }

    if (confirm(isHost ? "End call for all participants?" : "Are you sure you want to leave the meeting?")) {
      try {
        await leaveMeetingAction(participantId);
      } catch (err) {
        console.error("Failed to cleanly leave: ", err);
      }
      router.push(isSignedIn ? "/dashboard" : "/");
    }
  };

  const isHost = !!(isLoaded && isSignedIn && user && meetingState && user.id === meetingState.hostId);

  // Simulate speaking indicator triggers for animation
  React.useEffect(() => {
    if (meetingState?.status !== "ACTIVE") return;
    
    const interval = setInterval(() => {
      setParticipants(prev => 
        prev.map(p => {
          // Host or Guest speaking toggler
          if (p.role === "HOST" && Math.random() > 0.6) {
            return { ...p, isSpeaking: true, isMuted: false };
          }
          if (p.role === "GUEST" && Math.random() > 0.8 && micActive) {
            return { ...p, isSpeaking: true };
          }
          return { ...p, isSpeaking: false };
        })
      );
    }, 3000);

    return () => clearInterval(interval);
  }, [meetingState?.status, micActive]);

  // Sync mic/cam toggles to local participant state card
  React.useEffect(() => {
    setParticipants(prev => 
      prev.map(p => {
        const isSelf = p.id === participantId || (isSignedIn && user && p.role === "MEMBER" && p.name === user.fullName);
        const isSelfGuest = p.role === "GUEST" && p.name === guestName;
        if (isSelf || isSelfGuest) {
          return {
            ...p,
            isMuted: !micActive,
            isVideoOff: !videoActive,
          };
        }
        return p;
      })
    );
  }, [micActive, videoActive]);

  if (!isLoaded || isLoading) {
    return (
      <div className="h-screen bg-background text-foreground flex flex-col items-center justify-center font-sans">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <span className="text-xs text-muted-foreground mt-3">Loading meeting room metadata...</span>
      </div>
    );
  }

  if (errorMsg || !meetingState) {
    return (
      <div className="h-screen bg-background text-foreground flex flex-col items-center justify-center p-4 font-sans">
        <AlertCircle className="w-12 h-12 text-rose-500 mb-3" />
        <h2 className="text-lg font-bold text-foreground mb-1">Failed to Connect</h2>
        <p className="text-xs text-muted-foreground text-center max-w-sm mb-4">{errorMsg || "Room is invalid."}</p>
        <Button onClick={() => router.push(isSignedIn ? "/dashboard" : "/")} className="bg-secondary hover:bg-secondary/80 border border-border text-foreground/80">
          Back to Dashboard
        </Button>
      </div>
    );
  }

  // 1. UPCOMING VIEW (State Waiting room)
  if (meetingState.status === "UPCOMING") {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4 relative font-sans">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-indigo-500/10 rounded-full blur-[110px] pointer-events-none" />

        <Card className="w-full max-w-md bg-zinc-950/80 border-zinc-900 shadow-2xl p-6 backdrop-blur-xl space-y-6 text-center animate-in fade-in zoom-in-95 duration-200">
          <div className="flex flex-col items-center space-y-2">
            <div className="p-3 rounded-full bg-secondary border border-border text-primary animate-pulse-slow">
              <Sparkles className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">{meetingState.title}</h1>
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold">Status: Upcoming Room</p>
          </div>

          <div className="p-4 rounded-xl bg-secondary/50 border border-border text-left space-y-3">
            <h3 className="text-xs font-semibold text-foreground/80">Room Status</h3>
            <p className="text-xs text-muted-foreground leading-normal">
              {isHost
                ? "As the meeting Host, you must explicitly start this session before participants can enter the video call."
                : "The meeting room has been configured. Waiting for the Host to arrive and start the conference call."}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {isHost ? (
              <Button
                onClick={handleStartMeeting}
                className="w-full bg-primary hover:bg-primary/95 text-primary-foreground font-semibold shadow-lg shadow-primary/15"
              >
                <Play className="w-4 h-4 mr-2" /> Start Meeting Room Now
              </Button>
            ) : (
              <div className="text-xs text-primary bg-primary/10 border border-primary/20 p-2 rounded-lg font-medium flex items-center justify-center">
                <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin text-primary" />
                <span>Waiting on Host to launch room...</span>
              </div>
            )}

            <Button
              variant="outline"
              onClick={() => router.push(isSignedIn ? "/dashboard" : "/")}
              className="w-full border-border bg-card/25 text-foreground/80 hover:bg-secondary"
            >
              Cancel
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // 2. COMPLETED VIEW
  if (meetingState.status === "COMPLETED") {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4 relative font-sans">
        <Card className="w-full max-w-md bg-card border-border shadow-2xl p-6 text-center space-y-6">
          <div className="flex flex-col items-center space-y-2">
            <ShieldAlert className="w-12 h-12 text-muted-foreground/60" />
            <h1 className="text-xl font-bold text-foreground">Meeting Concluded</h1>
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold">Room has ended</p>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            The Host has concluded this call session.
          </p>

          <Button
            onClick={() => router.push(isSignedIn ? "/dashboard" : "/")}
            className="w-full bg-primary hover:bg-primary/95 text-primary-foreground font-semibold"
          >
            Exit to Workspace
          </Button>
        </Card>
      </div>
    );
  }

  // 3. ACTIVE MEETING ROOM VIEW
  return (
    <LiveKitMeetingRoom
      meetingId={meetingId}
      participantId={participantId}
      guestName={guestName}
      isHost={isHost}
      onLeave={handleLeaveMeeting}
      meetingTitle={meetingState.title}
    />
  );
}
