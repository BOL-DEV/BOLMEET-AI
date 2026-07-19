"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import NextLink from "next/link";
import { useSession } from "next-auth/react";
import { 
  Video, 
  Sparkles, 
  ArrowRight, 
  ArrowUpRight, 
  BrainCircuit, 
  ShieldCheck, 
  ListTodo,
  Check,
  MessagesSquare,
  HelpCircle,
  TrendingUp,
  Cpu,
  MonitorPlay
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export default function LandingPage() {
  const router = useRouter();
  const { status } = useSession();

  React.useEffect(() => {
    if (status === "authenticated") {
      router.replace("/dashboard");
    }
  }, [status, router]);

  const [isJoinOpen, setIsJoinOpen] = React.useState(false);
  const [meetingCode, setMeetingCode] = React.useState("");

  if (status === "authenticated") {
    return (
      <div className="min-h-screen bg-[#070709] flex flex-col items-center justify-center font-sans">
        <div className="w-8 h-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin mb-3" />
        <div className="text-zinc-400 text-xs tracking-wide">Entering workspace...</div>
      </div>
    );
  }

  // Simulated AI Transcript Typing states for Landing Page micro-interactions
  const [activeTab, setActiveTab] = React.useState<"transcript" | "decisions" | "tasks">("transcript");
  const [simulatedTranscripts, setSimulatedTranscripts] = React.useState([
    { name: "Sarah J.", role: "Product lead", text: "Let's review the Q3 dashboard design updates. I think the glassmorphism fits perfectly." },
    { name: "Bruce B.", role: "Engineer", text: "Looks amazing. I'll make sure the React Query refetch rules don't hammer the database on transitions." },
  ]);
  const [newChatText, setNewChatText] = React.useState("");
  const [chatAuthor, setChatAuthor] = React.useState("Sarah J.");

  const handleSimulatedAddChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChatText.trim()) return;
    setSimulatedTranscripts(prev => [
      ...prev,
      { name: chatAuthor, role: chatAuthor === "Sarah J." ? "Product Lead" : "Engineer", text: newChatText.trim() }
    ]);
    setNewChatText("");
    // Toggle simulated author for variety
    setChatAuthor(prev => prev === "Sarah J." ? "Bruce B." : "Sarah J.");
  };

  const handleJoinMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    if (meetingCode.trim()) {
      router.push(`/join/${meetingCode.trim()}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#070709] text-zinc-100 flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-400 relative overflow-hidden">
      {/* Dynamic ambient grid backgrounds */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f29370f_1px,transparent_1px),linear-gradient(to_bottom,#1f29370f_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />
      
      {/* High-end ambient glows */}
      <div className="absolute top-[-10%] left-[10%] w-[600px] h-[600px] bg-emerald-500/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-[20%] right-[-10%] w-[500px] h-[500px] bg-green-600/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="sticky top-0 z-40 w-full border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md">
        <div className="container max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center space-x-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-green-700 shadow-md shadow-emerald-500/10">
              <Video className="h-4.5 w-4.5 text-white" />
            </div>
            <span className="text-base font-bold tracking-tight text-white">
              BOLMEET <span className="text-emerald-500 font-extrabold text-[10px]">AI</span>
            </span>
          </div>

          <nav className="hidden md:flex space-x-8 text-xs font-semibold text-zinc-400">
            <a href="#features" className="hover:text-white transition-colors">Core Intelligence</a>
            <a href="#demo" className="hover:text-white transition-colors">Workspace Simulator</a>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing Structure</a>
          </nav>

          <div className="flex items-center space-x-2">
            <NextLink href="/login" className="text-xs font-semibold text-zinc-400 hover:text-white transition-colors px-3 py-2">
              Dashboard
            </NextLink>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsJoinOpen(true)}
              className="border-zinc-800 bg-zinc-900/40 text-zinc-300 hover:bg-zinc-800 hover:text-white text-xs px-3.5 rounded-xl h-8 font-medium"
            >
              Join Meeting
            </Button>
            <NextLink href="/login">
              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 rounded-xl h-8 shadow-lg shadow-emerald-500/15">
                Get Started
              </Button>
            </NextLink>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative flex-1 flex flex-col items-center justify-center text-center px-4 sm:px-6 lg:px-8 py-20 sm:py-28 max-w-5xl mx-auto z-10">
        {/* Sparkle banner pill */}
        <div className="inline-flex items-center space-x-2 rounded-full border border-emerald-500/30 bg-emerald-500/5 px-4.5 py-1.5 text-[10px] font-bold text-emerald-400 uppercase tracking-wider mb-8 animate-pulse">
          <Sparkles className="h-3 w-3" />
          <span>Next-Generation Meeting Intelligence</span>
        </div>

        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white leading-[1.08] mb-6 select-none">
          Meetings, Transformed by{" "}
          <span className="bg-gradient-to-r from-emerald-400 via-green-400 to-teal-400 bg-clip-text text-transparent block sm:inline">
            Active Intelligence.
          </span>
        </h1>

        <p className="max-w-2xl text-sm sm:text-base text-zinc-400 leading-relaxed mb-10">
          Conduct standard meeting calls with a built-in AI teammate. Detect key decisions, automatically compile and assign tasks, construct reports, and query past conversations with semantic memory.
        </p>

        <div className="flex flex-col sm:flex-row gap-3.5 justify-center w-full max-w-md">
          <NextLink href="/register">
            <Button size="lg" className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm px-6 rounded-xl shadow-xl shadow-emerald-500/20 h-11">
              Start Free Trial <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </NextLink>
          <Button
            variant="outline"
            size="lg"
            onClick={() => setIsJoinOpen(true)}
            className="w-full sm:w-auto border-zinc-800 bg-zinc-900/30 text-zinc-300 hover:bg-zinc-800 hover:text-white text-sm px-6 rounded-xl h-11"
          >
            Join as Guest
          </Button>
        </div>

        {/* Dashboard Visualizer Panel (Interactive Workspace Simulator) */}
        <div id="demo" className="mt-16 sm:mt-20 w-full border border-zinc-900 rounded-2xl bg-zinc-950/40 p-3.5 shadow-2xl relative overflow-hidden group">
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#070709] via-[#070709]/80 to-transparent z-10 pointer-events-none" />
          <div className="aspect-16/9.5 w-full rounded-xl border border-zinc-900 bg-zinc-950/70 flex flex-col relative overflow-hidden">
            {/* Header simulation */}
            <div className="h-11 border-b border-zinc-900 bg-zinc-950/80 flex items-center justify-between px-4 shrink-0">
              <div className="flex space-x-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-zinc-800" />
                <div className="w-2.5 h-2.5 rounded-full bg-zinc-800" />
                <div className="w-2.5 h-2.5 rounded-full bg-zinc-800" />
              </div>
              <div className="text-[10px] text-zinc-500 font-mono">bolmeet.ai/join/weekly-sync-392</div>
              <div className="flex items-center space-x-1 text-emerald-400 bg-emerald-950/30 border border-emerald-900/20 px-2 py-0.5 rounded text-[9px] font-bold">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                <span>COPILOT ACTIVE</span>
              </div>
            </div>

            {/* Grid Layout simulation */}
            <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-3 p-3 min-h-0">
              {/* Left Column: video cells */}
              <div className="md:col-span-2 grid grid-rows-2 gap-3">
                <div className="rounded-xl border border-zinc-900 bg-zinc-900/20 flex flex-col justify-between p-3 relative overflow-hidden group-hover:border-emerald-500/20 transition-all">
                  <div className="absolute top-3 right-3 p-1 rounded bg-black/40 text-[9px] text-zinc-400">Camera Active</div>
                  <div className="h-20 flex items-center justify-center">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-600 to-green-800 flex items-center justify-center text-white text-xs font-bold shadow-lg">SJ</div>
                  </div>
                  <div className="text-zinc-400 font-semibold text-[10px] text-left">Sarah Jenkins (Product Lead)</div>
                </div>
                <div className="rounded-xl border border-zinc-900 bg-zinc-900/20 flex flex-col justify-between p-3 relative overflow-hidden group-hover:border-emerald-500/20 transition-all">
                  <div className="absolute top-3 right-3 p-1 rounded bg-black/40 text-[9px] text-zinc-400">Microphone Active</div>
                  <div className="h-20 flex items-center justify-center">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-zinc-700 to-zinc-900 flex items-center justify-center text-white text-xs font-bold shadow-lg">BB</div>
                  </div>
                  <div className="text-zinc-400 font-semibold text-[10px] text-left">Bruce Banner (Engineer)</div>
                </div>
              </div>

              {/* Right Column: AI Teammate side panel */}
              <div className="rounded-xl border border-zinc-900 bg-zinc-950 p-3 flex flex-col text-left text-xs overflow-hidden select-none min-h-0">
                {/* Tabs */}
                <div className="flex border-b border-zinc-900 pb-2 mb-3 shrink-0 gap-1.5">
                  <button
                    onClick={() => setActiveTab("transcript")}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${activeTab === "transcript" ? "bg-emerald-950/40 text-emerald-400 border border-emerald-900/20" : "text-zinc-500 hover:text-zinc-300"}`}
                  >
                    Transcript
                  </button>
                  <button
                    onClick={() => setActiveTab("decisions")}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${activeTab === "decisions" ? "bg-emerald-950/40 text-emerald-400 border border-emerald-900/20" : "text-zinc-500 hover:text-zinc-300"}`}
                  >
                    Decisions
                  </button>
                  <button
                    onClick={() => setActiveTab("tasks")}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${activeTab === "tasks" ? "bg-emerald-950/40 text-emerald-400 border border-emerald-900/20" : "text-zinc-500 hover:text-zinc-300"}`}
                  >
                    Tasks
                  </button>
                </div>

                {/* Tab content wrapper */}
                <div className="flex-1 overflow-y-auto min-h-0 space-y-3 pr-0.5">
                  {activeTab === "transcript" && (
                    <div className="space-y-2.5">
                      {simulatedTranscripts.map((t, idx) => (
                        <div key={idx} className="p-2 rounded-lg border border-zinc-900 bg-zinc-900/25 space-y-0.5 animate-in fade-in slide-in-from-bottom-1 duration-150">
                          <div className="flex justify-between items-center text-[9px] font-bold text-zinc-500">
                            <span>{t.name} · {t.role}</span>
                          </div>
                          <p className="text-2xs text-zinc-400 font-medium leading-relaxed">{t.text}</p>
                        </div>
                      ))}

                      {/* Interactive Add Chat Input */}
                      <form onSubmit={handleSimulatedAddChat} className="pt-1.5 flex gap-1.5">
                        <input
                          type="text"
                          value={newChatText}
                          onChange={(e) => setNewChatText(e.target.value)}
                          placeholder={`Type dialogue for ${chatAuthor}...`}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-zinc-900 bg-zinc-950 text-2xs text-zinc-300 placeholder-zinc-700 focus:outline-none focus:border-zinc-800"
                        />
                        <button type="submit" className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-3xs uppercase tracking-wider transition-all">
                          Say
                        </button>
                      </form>
                    </div>
                  )}

                  {activeTab === "decisions" && (
                    <div className="space-y-2">
                      <div className="p-2.5 rounded-lg border border-emerald-900/20 bg-emerald-950/10 text-emerald-400 space-y-1">
                        <div className="text-[9px] font-bold text-emerald-500 uppercase tracking-wider">Approved Decision</div>
                        <p className="text-2xs leading-relaxed font-semibold">Integrate dynamic Next.js page lazy loaders to speed up initial site response.</p>
                      </div>
                      <div className="p-2.5 rounded-lg border border-zinc-900 bg-zinc-900/20 text-zinc-400 space-y-1">
                        <div className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Confidence Metric</div>
                        <p className="text-2xs font-medium">Auto-extracted decision: 98% probability confidence.</p>
                      </div>
                    </div>
                  )}

                  {activeTab === "tasks" && (
                    <div className="space-y-2">
                      <div className="p-2 rounded-lg border border-zinc-900 bg-zinc-900/10 text-zinc-400 flex items-start gap-2">
                        <ListTodo className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-2xs font-semibold text-zinc-300">Set Query Provider defaults cache limits</p>
                          <p className="text-[10px] text-zinc-500">Assignee: Bruce Banner · Monday</p>
                        </div>
                      </div>
                      <div className="p-2 rounded-lg border border-zinc-900 bg-zinc-900/10 text-zinc-400 flex items-start gap-2">
                        <ListTodo className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-2xs font-semibold text-zinc-300">Optimize landing screen visual layouts grid</p>
                          <p className="text-[10px] text-zinc-500">Assignee: Sarah Jenkins · Tomorrow</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Intelligence Grid Section */}
      <section id="features" className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 border-t border-zinc-900 relative">
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-4">
            Everything your workspace needs for collaborative intelligence.
          </h2>
          <p className="text-zinc-400 text-sm sm:text-base">
            Built as a modern, zero-config meeting intelligence environment optimized for high-velocity teams.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Feature 1 */}
          <div className="rounded-2xl border border-zinc-900 bg-zinc-950/45 p-6 hover:border-zinc-800 hover:bg-zinc-900/20 transition-all duration-200 text-left">
            <div className="w-10 h-10 rounded-xl bg-emerald-950/30 border border-emerald-900/30 flex items-center justify-center text-emerald-400 mb-5">
              <Cpu className="w-4.5 h-4.5" />
            </div>
            <h3 className="font-bold text-sm text-zinc-200 mb-2">Gemini Agent Reasoning</h3>
            <p className="text-zinc-500 text-2xs leading-relaxed font-medium">
              Sophisticated extraction agents process meeting transcripts in real-time, retrieving decisions and key action items automatically.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="rounded-2xl border border-zinc-900 bg-zinc-950/45 p-6 hover:border-zinc-800 hover:bg-zinc-900/20 transition-all duration-200 text-left">
            <div className="w-10 h-10 rounded-xl bg-emerald-950/30 border border-emerald-900/30 flex items-center justify-center text-emerald-400 mb-5">
              <BrainCircuit className="w-4.5 h-4.5" />
            </div>
            <h3 className="font-bold text-sm text-zinc-200 mb-2">pgvector Semantic Memory</h3>
            <p className="text-zinc-500 text-2xs leading-relaxed font-medium">
              Query past strategy meetings, conversations, or decisions. Ask natural questions like "What did Sarah propose about design transitions?"
            </p>
          </div>

          {/* Feature 3 */}
          <div className="rounded-2xl border border-zinc-900 bg-zinc-950/45 p-6 hover:border-zinc-800 hover:bg-zinc-900/20 transition-all duration-200 text-left">
            <div className="w-10 h-10 rounded-xl bg-emerald-950/30 border border-emerald-900/30 flex items-center justify-center text-emerald-400 mb-5">
              <ShieldCheck className="w-4.5 h-4.5" />
            </div>
            <h3 className="font-bold text-sm text-zinc-200 mb-2">Auth.js Secure Workspaces</h3>
            <p className="text-zinc-500 text-2xs leading-relaxed font-medium">
              Hardened route protection middleware, admin settings panel, invite directories, and flexible role validation mechanisms.
            </p>
          </div>

          {/* Feature 4 */}
          <div className="rounded-2xl border border-zinc-900 bg-zinc-950/45 p-6 hover:border-zinc-800 hover:bg-zinc-900/20 transition-all duration-200 text-left">
            <div className="w-10 h-10 rounded-xl bg-emerald-950/30 border border-emerald-900/30 flex items-center justify-center text-emerald-400 mb-5">
              <MonitorPlay className="w-4.5 h-4.5" />
            </div>
            <h3 className="font-bold text-sm text-zinc-200 mb-2">LiveKit Media Core</h3>
            <p className="text-zinc-500 text-2xs leading-relaxed font-medium">
              Dynamic page lazy code splitting, low-latency audio/video rendering engines, real-time message relays, and screen shares.
            </p>
          </div>
        </div>
      </section>

      {/* Pricing Tiers Section */}
      <section id="pricing" className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-24 border-t border-zinc-900 relative">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl font-extrabold text-white tracking-tight mb-3">
            Simple, flat workspace tier pricing
          </h2>
          <p className="text-zinc-500 text-xs sm:text-sm font-semibold uppercase tracking-wider text-emerald-400">
            No per-minute billing. Flat SaaS rates for your entire workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {/* Tier 1 */}
          <div className="rounded-2xl border border-zinc-900 bg-zinc-950 p-8 flex flex-col justify-between text-left hover:border-zinc-800 transition-all relative">
            <div className="space-y-4">
              <h3 className="font-bold text-zinc-200 text-lg">Standard Workspace</h3>
              <p className="text-zinc-500 text-2xs">Perfect for growing startups and dev squads.</p>
              <div className="text-3xl font-extrabold text-white">$29<span className="text-zinc-600 text-xs font-semibold">/month</span></div>
              <ul className="space-y-2 pt-4 border-t border-zinc-900 text-2xs text-zinc-400 font-medium">
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Up to 15 team workspace members</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> LiveKit high-definition call streams</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Gemini V1 structured summaries</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Slack integration channel alerts</li>
              </ul>
            </div>
            <NextLink href="/register" className="mt-8">
              <Button className="w-full bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-white font-bold text-xs rounded-xl py-2">
                Deploy Standard Plan
              </Button>
            </NextLink>
          </div>

          {/* Tier 2 */}
          <div className="rounded-2xl border border-emerald-500/20 bg-zinc-950 p-8 flex flex-col justify-between text-left hover:border-emerald-500/30 transition-all relative">
            <div className="absolute top-4 right-4 text-[9px] font-extrabold uppercase tracking-widest text-emerald-400 bg-emerald-950/45 px-2 py-0.5 rounded border border-emerald-500/30">
              Enterprise Ready
            </div>
            <div className="space-y-4">
              <h3 className="font-bold text-zinc-200 text-lg">Enterprise Scale</h3>
              <p className="text-zinc-500 text-2xs">For high-velocity engineering organizations.</p>
              <div className="text-3xl font-extrabold text-white">$89<span className="text-zinc-600 text-xs font-semibold">/month</span></div>
              <ul className="space-y-2 pt-4 border-t border-zinc-900 text-2xs text-zinc-400 font-medium">
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Unlimited workspace team directories</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> LiveKit low-latency streams</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> pgvector Semantic historic search queries</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Priority Gemini report generation queue</li>
              </ul>
            </div>
            <NextLink href="/register" className="mt-8">
              <Button className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl py-2 shadow-lg shadow-emerald-600/10">
                Deploy Enterprise Plan
              </Button>
            </NextLink>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-900 bg-zinc-950 py-12 text-[10px] text-zinc-500 mt-auto shrink-0 select-none">
        <div className="container max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between px-4 sm:px-6 lg:px-8 gap-4">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-zinc-400">BOLMEET AI</span>
            <span>© 2026. All rights reserved.</span>
          </div>
          <div className="flex space-x-6">
            <a href="#" className="hover:text-zinc-300 transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-zinc-300 transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-zinc-300 transition-colors">GitHub Repository</a>
          </div>
        </div>
      </footer>

      {/* Dialog for Joining Meeting */}
      <Dialog isOpen={isJoinOpen} onClose={() => setIsJoinOpen(false)}>
        <form onSubmit={handleJoinMeeting}>
          <DialogHeader>
            <DialogTitle className="text-white">Join Meeting as Guest</DialogTitle>
            <DialogDescription className="text-zinc-400">
              Enter the unique 6-character meeting code (e.g. 8XK29P) to join the meeting room instantly.
            </DialogDescription>
          </DialogHeader>

          <div className="my-6 text-left">
            <label htmlFor="meetingCode" className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
              Meeting Code / Slug
            </label>
            <Input
              id="meetingCode"
              placeholder="e.g. 8XK29P"
              value={meetingCode}
              onChange={(e) => setMeetingCode(e.target.value)}
              className="bg-zinc-900 border-zinc-800 text-zinc-200 placeholder-zinc-600 focus:ring-emerald-500"
              required
              autoFocus
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsJoinOpen(false)}
              className="text-zinc-400 hover:bg-zinc-900"
            >
              Cancel
            </Button>
            <Button type="submit" className="bg-primary hover:bg-primary/95 text-white">
              Continue to Room <ArrowUpRight className="w-4 h-4 ml-1.5" />
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
