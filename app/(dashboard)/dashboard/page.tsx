"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { 
  Video, 
  Plus, 
  Sparkles, 
  ListTodo, 
  Users,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Building2,
  FileCheck,
  FolderDot
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MeetingCard } from "@/features/meetings/components/meeting-card";
import { useSession } from "next-auth/react";
import { createMeetingAction } from "@/features/meetings/actions";

interface DBMeeting {
  id: string;
  title: string;
  meetingCode: string;
  status: "UPCOMING" | "ACTIVE" | "COMPLETED";
  createdAt: string;
  hostId?: string;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-8 animate-pulse text-left font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-64 bg-zinc-900 rounded-lg" />
          <div className="h-4 w-96 bg-zinc-900/60 rounded-lg" />
        </div>
        <div className="h-10 w-36 bg-zinc-900 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-32 bg-zinc-900/80 rounded-2xl border border-zinc-900 p-5 flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <div className="h-4 w-28 bg-zinc-800 rounded" />
              <div className="h-7 w-7 bg-zinc-800 rounded-lg" />
            </div>
            <div className="h-8 w-16 bg-zinc-800 rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="space-y-3">
            <div className="h-5 w-40 bg-zinc-900 rounded" />
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-20 bg-zinc-900/50 rounded-xl border border-zinc-900" />
            ))}
          </div>
        </div>
        <div className="space-y-4">
          <div className="h-5 w-40 bg-zinc-900 rounded" />
          <div className="h-52 bg-zinc-900/60 rounded-2xl border border-zinc-900" />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const user = session?.user;

  // State lists
  const [meetings, setMeetings] = React.useState<DBMeeting[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isMeetingsLoading, setIsMeetingsLoading] = React.useState(true);

  // Pagination states
  const [currentPage, setCurrentPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalCount, setTotalCount] = React.useState(0);
  const limit = 5;

  // Workspace stats states
  const [workspaceMembersCount, setWorkspaceMembersCount] = React.useState(1);
  const [slackConnected, setSlackConnected] = React.useState(false);
  const [activeOrgName, setActiveOrgName] = React.useState("My Workspace");

  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [isLinkOpen, setIsLinkOpen] = React.useState(false);
  
  // Creation form states
  const [newTitle, setNewTitle] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [allowGuests, setAllowGuests] = React.useState(true);
  const [isPrivate, setIsPrivate] = React.useState(false);
  
  const [generatedLink, setGeneratedLink] = React.useState("");
  const [isCopied, setIsCopied] = React.useState(false);

  // Fetch workspace details and slack integration
  React.useEffect(() => {
    if (user) {
      loadWorkspaceStats();
    }
  }, [user]);

  // Fetch paginated meetings
  React.useEffect(() => {
    fetchMeetings(currentPage);
  }, [currentPage]);

  const loadWorkspaceStats = async () => {
    try {
      const orgsRes = await fetch("/api/organizations");
      if (orgsRes.ok) {
        const orgsData = await orgsRes.json();
        const orgsList = orgsData.organizations || [];
        if (orgsList.length > 0) {
          const savedId = localStorage.getItem("bolmeet_active_org_id");
          const activeOrg = orgsList.find((o: any) => o.id === savedId) || orgsList[0];
          
          // Re-sync localStorage in case it wasn't set or was stale
          localStorage.setItem("bolmeet_active_org_id", activeOrg.id);

          setActiveOrgName(activeOrg.name);
          setWorkspaceMembersCount(activeOrg._count?.memberships || 1);

          // Fetch Slack integration status
          const slackRes = await fetch(`/api/integrations?organizationId=${activeOrg.id}`);
          if (slackRes.ok) {
            const slackData = await slackRes.json();
            setSlackConnected(!!slackData.integration?.status);
          }
        }
      }
    } catch (err) {
      console.error("[Dashboard] Error loading workspace metadata:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMeetings = async (page: number) => {
    setIsMeetingsLoading(true);
    try {
      const savedOrgId = localStorage.getItem("bolmeet_active_org_id") || "";
      const res = await fetch(`/api/meetings?limit=${limit}&page=${page}&organizationId=${savedOrgId}`);
      if (res.ok) {
        const data = await res.json();
        const mapped = (data.meetings || []).map((m: any) => ({
          id: m.id,
          title: m.title,
          meetingCode: m.meetingCode,
          status: m.status,
          createdAt: m.createdAt,
          hostId: m.host?.id,
        }));
        setMeetings(mapped);
        setTotalPages(data.totalPages || 1);
        setTotalCount(data.totalCount || 0);
      }
    } catch (err) {
      console.error("Failed to load meetings: ", err);
    } finally {
      setIsMeetingsLoading(false);
    }
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setIsMeetingsLoading(true);
    try {
      const savedOrgId = localStorage.getItem("bolmeet_active_org_id") || undefined;
      const meeting = await createMeetingAction(newTitle.trim(), newDesc.trim(), allowGuests, savedOrgId, isPrivate);
      
      // Update local view list and refresh current page
      fetchMeetings(currentPage);

      const appUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
      const link = `${appUrl}/join/${meeting.meetingCode}`;
      
      setGeneratedLink(link);
      setNewTitle("");
      setNewDesc("");
      setAllowGuests(true);
      setIsPrivate(false);
      setIsCreateOpen(false);
      setIsLinkOpen(true);
    } catch (err) {
      console.error(err);
      alert("Failed to create meeting.");
    } finally {
      setIsMeetingsLoading(false);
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
    const isHost = m && user && user.id === m.hostId;
    if (isHost && m.status === "UPCOMING") {
      router.push(`/meeting/${m.id}?autoStart=true`);
    } else {
      router.push(`/join/${code}`);
    }
  };

  const upcomingMeetings = meetings.filter(m => m.status === "UPCOMING" || m.status === "ACTIVE");
  const pastMeetings = meetings.filter(m => m.status === "COMPLETED");

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-200 text-left font-sans">
      {/* Welcome Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-900 pb-5">
        <div className="text-left space-y-1">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">{activeOrgName}</h1>
          <p className="text-zinc-400 text-xs font-medium">Create collaborative meeting rooms, share links, and inspect AI summaries.</p>
        </div>
        
        <div className="flex items-center space-x-3 shrink-0">
          <Button 
            onClick={() => setIsCreateOpen(true)}
            className="bg-primary hover:bg-primary/95 text-white font-semibold text-xs py-2 px-4 rounded-xl shadow-lg shadow-emerald-500/10 flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-4 h-4" /> Create Meeting
          </Button>
        </div>
      </div>

      {/* Grid Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Meetings */}
        <Card className="bg-zinc-950 border border-zinc-900 p-5 flex flex-col justify-between hover:border-zinc-800 transition-all">
          <div className="flex items-center justify-between mb-4">
            <span className="text-2xs font-bold text-zinc-500 uppercase tracking-wider">Total Logs</span>
            <div className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400">
              <FolderDot className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-bold text-white mb-1">{totalCount}</div>
            <p className="text-3xs text-zinc-500">Meetings in this workspace</p>
          </div>
        </Card>

        {/* Workspace Members */}
        <Card className="bg-zinc-950 border border-zinc-900 p-5 flex flex-col justify-between hover:border-zinc-800 transition-all">
          <div className="flex items-center justify-between mb-4">
            <span className="text-2xs font-bold text-zinc-500 uppercase tracking-wider">Team Directory</span>
            <div className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-bold text-white mb-1">{workspaceMembersCount}</div>
            <p className="text-3xs text-zinc-500">Registered workspace members</p>
          </div>
        </Card>

        {/* AI Gateway status */}
        <Card className="bg-zinc-950 border border-zinc-900 p-5 flex flex-col justify-between hover:border-zinc-800 transition-all relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl group-hover:bg-emerald-500/10 transition-all" />
          <div className="flex items-center justify-between mb-4">
            <span className="text-2xs font-bold text-zinc-500 uppercase tracking-wider">AI Gateway</span>
            <div className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-emerald-500">
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-bold text-white mb-1 flex items-baseline gap-1.5">
              Active <span className="text-3xs font-semibold text-emerald-400 uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/10">Unified</span>
            </div>
            <p className="text-3xs text-zinc-500">Provider-agnostic agent router</p>
          </div>
        </Card>

        {/* Integrations Status */}
        <Card className="bg-zinc-950 border border-zinc-900 p-5 flex flex-col justify-between hover:border-zinc-800 transition-all">
          <div className="flex items-center justify-between mb-4">
            <span className="text-2xs font-bold text-zinc-500 uppercase tracking-wider">Slack Connection</span>
            <div className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400">
              <FileCheck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className={`text-sm font-bold uppercase mb-1.5 tracking-wider ${slackConnected ? "text-emerald-400" : "text-zinc-500"}`}>
              {slackConnected ? "● Connected" : "Not configured"}
            </div>
            <p className="text-3xs text-zinc-500">Slack webhooks notifications status</p>
          </div>
        </Card>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Meetings Listings */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Upcoming Section */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 text-left">Upcoming Meetings</h2>
            {isMeetingsLoading ? (
              <div className="p-6 rounded-xl border border-zinc-900 bg-zinc-950/40 flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-emerald-500 animate-spin" />
              </div>
            ) : upcomingMeetings.length === 0 ? (
              <Card className="bg-zinc-950/60 border border-zinc-900 p-6 text-center rounded-xl">
                <Video className="w-6 h-6 text-zinc-700 mx-auto mb-2" />
                <div className="text-xs font-semibold text-zinc-400">No upcoming meetings scheduled</div>
                <p className="text-3xs text-zinc-600 max-w-xs mx-auto mt-1 leading-relaxed">
                  Setup a new room title and configurations using the button above.
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {upcomingMeetings.map((m) => (
                  <MeetingCard
                    key={m.id}
                    id={m.id}
                    title={m.title}
                    meetingCode={m.meetingCode}
                    status={m.status}
                    createdAt={new Date(m.createdAt)}
                    onJoin={handleJoinByCode}
                    isHost={!!(user && user.id === m.hostId)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Completed Section */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 text-left">Completed Meetings</h2>
            {isMeetingsLoading ? (
              <div className="p-6 rounded-xl border border-zinc-900 bg-zinc-950/40 flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-emerald-500 animate-spin" />
              </div>
            ) : pastMeetings.length === 0 ? (
              <Card className="bg-zinc-950/60 border border-zinc-900 p-6 text-center text-zinc-500 text-xs font-medium rounded-xl">
                No meetings completed in this workspace yet.
              </Card>
            ) : (
              <div className="space-y-3">
                {pastMeetings.map((m) => (
                  <MeetingCard
                    key={m.id}
                    id={m.id}
                    title={m.title}
                    meetingCode={m.meetingCode}
                    status={m.status}
                    createdAt={new Date(m.createdAt)}
                    onJoin={handleJoinByCode}
                    isHost={!!(user && user.id === m.hostId)}
                  />
                ))}
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-zinc-900 pt-4 mt-4">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1 || isMeetingsLoading}
                  className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-950 text-xs font-semibold text-zinc-300 hover:bg-zinc-900 transition-all disabled:opacity-40 disabled:cursor-not-allowed select-none"
                >
                  Previous
                </button>
                <span className="text-2xs font-semibold text-zinc-500">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages || isMeetingsLoading}
                  className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-950 text-xs font-semibold text-zinc-300 hover:bg-zinc-900 transition-all disabled:opacity-40 disabled:cursor-not-allowed select-none"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Information Panel */}
        <div className="space-y-4">
          <Card className="bg-zinc-950 border border-zinc-900 p-5 space-y-4 rounded-xl">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
              <span className="font-bold text-zinc-300 text-xs tracking-wider uppercase">Workspace Security</span>
              <Sparkles className="w-4 h-4 text-emerald-500" />
            </div>

            <div className="space-y-3 text-left">
              <div className="p-3 rounded-lg border border-zinc-900/60 bg-zinc-900/10 text-xs space-y-1.5">
                <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> Auth.js Sessions Active
                </div>
                <p className="text-zinc-500 text-3xs leading-relaxed">
                  Workspace members, roles, and invitations are validated directly through Auth.js JWT sessions and Prisma.
                </p>
              </div>

              <div className="p-3 rounded-lg border border-zinc-900/60 bg-zinc-900/10 text-xs space-y-1.5">
                <div className="font-semibold text-zinc-300 flex items-center gap-1.5">
                  <ListTodo className="w-3.5 h-3.5 text-zinc-500" /> AI Teammate
                </div>
                <p className="text-zinc-500 text-3xs leading-relaxed">
                  Auto-transcribes meeting sessions, assigns tasks, logs decisions, and builds comprehensive summaries dynamically.
                </p>
              </div>

              <div className="p-3 rounded-lg border border-zinc-900/60 bg-zinc-900/10 text-xs space-y-1.5">
                <div className="font-semibold text-zinc-300 flex items-center gap-1.5">
                  <FolderDot className="w-3.5 h-3.5 text-zinc-500" /> Storage Gateway
                </div>
                <p className="text-zinc-500 text-3xs leading-relaxed">
                  Decouples uploads of recordings, screenshots, and meeting documents in organization-isolated cloud folders.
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
            <DialogTitle className="text-white">Create New Conference Room</DialogTitle>
            <DialogDescription className="text-zinc-400">
              Configure access controls and titles for the meeting invitation.
            </DialogDescription>
          </DialogHeader>

          <div className="my-6 space-y-4 text-left">
            <div className="space-y-2">
              <label htmlFor="meetingTitle" className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">
                Meeting Title
              </label>
              <Input
                id="meetingTitle"
                placeholder="e.g. Frontend Architecture Sync"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="bg-zinc-900 border-zinc-800 text-zinc-200 placeholder-zinc-600 focus:ring-emerald-500"
                required
                disabled={isMeetingsLoading}
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="meetingDesc" className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">
                Description (Optional)
              </label>
              <Input
                id="meetingDesc"
                placeholder="e.g. Reviewing Next.js layouts and routing patterns"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="bg-zinc-900 border-zinc-800 text-zinc-200 placeholder-zinc-600 focus:ring-emerald-500"
                disabled={isMeetingsLoading}
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border border-zinc-800 bg-zinc-900/40">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-zinc-300">Allow Guest Joining</div>
                <div className="text-3xs text-zinc-500">Unauthenticated users can join with name prompt</div>
              </div>
              <input
                type="checkbox"
                checked={allowGuests}
                onChange={(e) => setAllowGuests(e.target.checked)}
                className="rounded border-zinc-800 text-emerald-500 bg-transparent focus:ring-0 w-4 h-4 cursor-pointer accent-emerald-500"
                disabled={isMeetingsLoading}
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border border-zinc-800 bg-zinc-900/40">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-zinc-300">Private Executive Meeting</div>
                <div className="text-3xs text-zinc-500">Only Host and organization Admins can retrieve reports, summaries, or exports</div>
              </div>
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="rounded border-zinc-800 text-emerald-500 bg-transparent focus:ring-0 w-4 h-4 cursor-pointer accent-emerald-500"
                disabled={isMeetingsLoading}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsCreateOpen(false)}
              className="text-zinc-400 hover:bg-zinc-900 hover:text-white"
              disabled={isMeetingsLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isMeetingsLoading} className="bg-primary hover:bg-primary/95 text-white">
              {isMeetingsLoading ? "Creating..." : "Create Room"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Dialog for Displaying Meeting Link */}
      <Dialog isOpen={isLinkOpen} onClose={() => setIsLinkOpen(false)}>
        <DialogHeader>
          <DialogTitle className="text-white flex items-center">
            <Sparkles className="w-5 h-5 text-emerald-500 mr-2 animate-pulse" /> Meeting Configured Successfully
          </DialogTitle>
          <DialogDescription className="text-zinc-400">
            Copy the invite link and share it with your team.
          </DialogDescription>
        </DialogHeader>

        <div className="my-6 text-left">
          <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
            Shareable Invitation Link
          </label>
          <div className="flex space-x-2">
            <Input
              value={generatedLink}
              readOnly
              className="bg-zinc-900 border-zinc-800 text-zinc-200 font-mono text-xs select-all focus:ring-0"
            />
            <Button
              type="button"
              onClick={copyToClipboard}
              className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300"
            >
              {isCopied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setIsLinkOpen(false)}
            className="text-zinc-400 hover:bg-zinc-900"
          >
            Close
          </Button>
          <Button
            type="button"
            onClick={() => {
              const code = generatedLink.substring(generatedLink.lastIndexOf("/") + 1);
              handleJoinByCode(code);
            }}
            className="bg-primary hover:bg-primary/95 text-white"
          >
            Join Gateway <ExternalLink className="w-4.5 h-4.5 ml-1.5" />
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
