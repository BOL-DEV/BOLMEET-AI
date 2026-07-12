"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { 
  Video, 
  Plus, 
  Calendar, 
  Sparkles, 
  ListTodo, 
  Users,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  ShieldCheck
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MeetingCard } from "@/features/meetings/components/meeting-card";
import { useUser } from "@clerk/nextjs";
import { createMeetingAction } from "@/features/meetings/actions";

interface DBMeeting {
  id: string;
  title: string;
  meetingCode: string;
  status: "UPCOMING" | "ACTIVE" | "COMPLETED";
  createdAt: string;
  hostClerkId?: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useUser();
  const [meetings, setMeetings] = React.useState<DBMeeting[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [isLinkOpen, setIsLinkOpen] = React.useState(false);
  
  // Creation form states
  const [newTitle, setNewTitle] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [allowGuests, setAllowGuests] = React.useState(true);
  
  const [generatedLink, setGeneratedLink] = React.useState("");
  const [isCopied, setIsCopied] = React.useState(false);

  // Fetch meetings
  React.useEffect(() => {
    fetchMeetings();
  }, []);

  const fetchMeetings = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/meetings");
      if (res.ok) {
        const data = await res.json();
        const mapped = data.map((m: any) => ({
          id: m.id,
          title: m.title,
          meetingCode: m.meetingCode,
          status: m.status,
          createdAt: m.createdAt,
          hostClerkId: m.host?.clerkId,
        }));
        setMeetings(mapped);
      }
    } catch (err) {
      console.error("Failed to load meetings: ", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setIsLoading(true);
    try {
      const meeting = await createMeetingAction(newTitle.trim(), newDesc.trim(), allowGuests);
      
      // Update list
      const mockMeeting: DBMeeting = {
        id: meeting.id,
        title: meeting.title,
        meetingCode: meeting.meetingCode,
        status: meeting.status as "UPCOMING",
        createdAt: meeting.createdAt.toString(),
        hostClerkId: user?.id,
      };
      setMeetings([mockMeeting, ...meetings]);

      const appUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
      const link = `${appUrl}/join/${meeting.meetingCode}`;
      
      setGeneratedLink(link);
      setNewTitle("");
      setNewDesc("");
      setAllowGuests(true);
      setIsCreateOpen(false);
      setIsLinkOpen(true);
    } catch (err) {
      console.error(err);
      alert("Failed to create meeting.");
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generatedLink);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy link: ", err);
    }
  };

  const handleJoinByCode = (code: string) => {
    const m = meetings.find(meeting => meeting.meetingCode === code);
    const isHost = m && user && user.id === m.hostClerkId;
    if (isHost && m.status === "UPCOMING") {
      router.push(`/meeting/${m.id}?autoStart=true`);
    } else {
      router.push(`/join/${code}`);
    }
  };

  // Separate listings
  const upcomingMeetings = meetings.filter(m => m.status === "UPCOMING" || m.status === "ACTIVE");
  const pastMeetings = meetings.filter(m => m.status === "COMPLETED");

  return (
    <div className="space-y-8 animate-in fade-in duration-200 text-left">
      {/* Welcome Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="text-left">
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Your Workspace Overview</h1>
          <p className="text-muted-foreground text-sm">Create, share, and schedule collaborative meeting rooms.</p>
        </div>
        
        <div className="flex items-center space-x-3">
          <Button 
            onClick={() => setIsCreateOpen(true)}
            className="bg-primary hover:bg-primary/95 text-primary-foreground font-semibold shadow-lg shadow-primary/10"
          >
            <Plus className="w-4 h-4 mr-2" /> Create Meeting
          </Button>
        </div>
      </div>

      {/* Grid Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card border-border p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <span className="text-2xs font-bold text-muted-foreground uppercase tracking-wider">Scheduled Meetings</span>
            <div className="p-1.5 rounded bg-secondary text-muted-foreground">
              <Video className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-bold text-foreground mb-1">{upcomingMeetings.length}</div>
            <p className="text-3xs text-muted-foreground/60">Upcoming or Active sessions</p>
          </div>
        </Card>

        <Card className="bg-card border-border p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <span className="text-2xs font-bold text-muted-foreground uppercase tracking-wider">Completed Meetings</span>
            <div className="p-1.5 rounded bg-secondary text-muted-foreground">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-bold text-foreground mb-1">{pastMeetings.length}</div>
            <p className="text-3xs text-muted-foreground/60">Archived conference lists</p>
          </div>
        </Card>

        <Card className="bg-card border-border p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <span className="text-2xs font-bold text-muted-foreground uppercase tracking-wider">Workspace Health</span>
            <div className="p-1.5 rounded bg-secondary text-primary">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-bold text-foreground mb-1">Active</div>
            <p className="text-3xs text-muted-foreground/60">Secure Clerk Auth instances</p>
          </div>
        </Card>

        <Card className="bg-card border-border p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <span className="text-2xs font-bold text-muted-foreground uppercase tracking-wider">Database Pools</span>
            <div className="p-1.5 rounded bg-secondary text-muted-foreground">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-bold text-foreground mb-1">Prisma</div>
            <p className="text-3xs text-muted-foreground/60">PostgreSQL core adapter</p>
          </div>
        </Card>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Meetings Listings */}
        <div className="lg:col-span-2 space-y-6">
          {/* Upcoming Section */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground text-left">Upcoming Meetings</h2>
            {isLoading ? (
              <div className="p-10 flex items-center justify-center bg-card border border-border rounded-xl">
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
              </div>
            ) : upcomingMeetings.length === 0 ? (
              <Card className="bg-card border border-border p-8 text-center">
                <Video className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                <div className="text-sm font-semibold text-muted-foreground">No upcoming meetings</div>
                <p className="text-xs text-muted-foreground/50 max-w-xs mx-auto mt-1 leading-relaxed">
                  Click "Create Meeting" above to set up a new conference room.
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {upcomingMeetings.map((m) => (
                  <MeetingCard
                    key={m.id}
                    title={m.title}
                    meetingCode={m.meetingCode}
                    status={m.status}
                    createdAt={new Date(m.createdAt)}
                    onJoin={handleJoinByCode}
                    isHost={!!(user && user.id === m.hostClerkId)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Completed Section */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground text-left">Completed Meetings</h2>
            {isLoading ? (
              <div className="p-10 flex items-center justify-center bg-card border border-border rounded-xl">
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
              </div>
            ) : pastMeetings.length === 0 ? (
              <Card className="bg-card border border-border p-6 text-center text-muted-foreground/50 text-xs font-semibold">
                No past meetings archived.
              </Card>
            ) : (
              <div className="space-y-3">
                {pastMeetings.map((m) => (
                  <MeetingCard
                    key={m.id}
                    title={m.title}
                    meetingCode={m.meetingCode}
                    status={m.status}
                    createdAt={new Date(m.createdAt)}
                    onJoin={handleJoinByCode}
                    isHost={!!(user && user.id === m.hostClerkId)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: AI Assistant Placeholder */}
        <div className="space-y-4">
          <Card className="bg-card border border-border p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="font-bold text-foreground/80 text-xs tracking-wider uppercase">Active Workspace Info</span>
              <Sparkles className="w-4 h-4 text-primary" />
            </div>

            <div className="space-y-3 text-left">
              <div className="p-3 rounded-lg border border-border bg-secondary/35 text-xs space-y-1.5">
                <div className="font-semibold text-primary flex items-center">
                  <ShieldCheck className="w-3.5 h-3.5 mr-1.5" /> Clerk Org Switcher Integrated
                </div>
                <p className="text-muted-foreground/80 text-3xs leading-relaxed">
                  Workspace members roles and invitations are validated directly through the Clerk Session Context API.
                </p>
              </div>

              <div className="p-3 rounded-lg border border-border bg-secondary/35 text-xs space-y-1.5">
                <div className="font-semibold text-foreground/80 flex items-center">
                  <ListTodo className="w-3.5 h-3.5 mr-1.5 text-muted-foreground/60" /> Phase 2 Meeting Engine
                </div>
                <p className="text-muted-foreground/80 text-3xs leading-relaxed">
                  Timeline MeetingEvents (JOINED, LEFT, SCREEN_STARTED, MEETING_STARTED) are recorded directly on database actions execution.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Dialog for Creating Meeting */}
      <Dialog isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)}>
        <form onSubmit={handleCreateMeeting}>
          <DialogHeader>
            <DialogTitle className="text-foreground">Create New Conference Room</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Configure access controls and titles for the meeting invitation.
            </DialogDescription>
          </DialogHeader>

          <div className="my-6 space-y-4 text-left">
            <div className="space-y-2">
              <label htmlFor="meetingTitle" className="block text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
                Meeting Title
              </label>
              <Input
                id="meetingTitle"
                placeholder="e.g. Frontend Architecture Sync"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="bg-secondary border-border text-foreground placeholder-muted-foreground/60 focus:ring-primary"
                required
                disabled={isLoading}
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="meetingDesc" className="block text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
                Description (Optional)
              </label>
              <Input
                id="meetingDesc"
                placeholder="e.g. Reviewing Next.js layouts and routing patterns"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="bg-secondary border-border text-foreground placeholder-muted-foreground/60 focus:ring-primary"
                disabled={isLoading}
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/40">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-foreground/80">Allow Guest Joining</div>
                <div className="text-3xs text-muted-foreground/75">Unauthenticated users can join with name prompt</div>
              </div>
              <input
                type="checkbox"
                checked={allowGuests}
                onChange={(e) => setAllowGuests(e.target.checked)}
                className="rounded border-border text-primary bg-transparent focus:ring-0 w-4 h-4 cursor-pointer"
                disabled={isLoading}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsCreateOpen(false)}
              className="text-muted-foreground hover:bg-secondary hover:text-foreground"
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading} className="bg-primary hover:bg-primary/95 text-primary-foreground">
              {isLoading ? "Creating..." : "Create Room"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Dialog for Displaying Meeting Link */}
      <Dialog isOpen={isLinkOpen} onClose={() => setIsLinkOpen(false)}>
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center">
            <Sparkles className="w-5 h-5 text-primary mr-2 animate-pulse" /> Meeting Configured Successfully
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Copy the invite link and share it with your team.
          </DialogDescription>
        </DialogHeader>

        <div className="my-6 text-left">
          <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            Shareable Invitation Link
          </label>
          <div className="flex space-x-2">
            <Input
              value={generatedLink}
              readOnly
              className="bg-secondary border-border text-foreground font-mono text-xs select-all focus:ring-0"
            />
            <Button
              type="button"
              onClick={copyToClipboard}
              className="bg-secondary hover:bg-secondary/80 border border-border text-foreground/80"
            >
              {isCopied ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setIsLinkOpen(false)}
            className="text-muted-foreground hover:bg-secondary"
          >
            Close
          </Button>
          <Button
            type="button"
            onClick={() => {
              const code = generatedLink.substring(generatedLink.lastIndexOf("/") + 1);
              handleJoinByCode(code);
            }}
            className="bg-primary hover:bg-primary/95 text-primary-foreground"
          >
            Join Gateway <ExternalLink className="w-4.5 h-4.5 ml-1.5" />
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
