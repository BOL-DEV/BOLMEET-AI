"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import NextLink from "next/link";
import { 
  Video, 
  Sparkles, 
  ArrowRight, 
  ArrowUpRight, 
  BrainCircuit, 
  ShieldCheck, 
  ListTodo 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export default function LandingPage() {
  const router = useRouter();
  const [isJoinOpen, setIsJoinOpen] = React.useState(false);
  const [meetingCode, setMeetingCode] = React.useState("");

  const handleJoinMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    if (meetingCode.trim()) {
      router.push(`/join/${meetingCode.trim()}`);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-primary/30 selection:text-primary">
      {/* Glow effects */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/3 right-1/4 w-[400px] h-[400px] bg-emerald-500/5 rounded-full blur-[150px] pointer-events-none" />

      {/* Header */}
      <header className="sticky top-0 z-40 w-full border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="container max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center space-x-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-emerald-700 shadow-md">
              <Video className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-foreground via-foreground/90 to-foreground/75 bg-clip-text text-transparent">
              BOLMEET <span className="text-primary font-extrabold">AI</span>
            </span>
          </div>

          <nav className="hidden md:flex space-x-8 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#workspace" className="hover:text-foreground transition-colors">Workspace</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
          </nav>

          <div className="flex items-center space-x-3">
            <NextLink href="/dashboard" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-3 py-2">
              Dashboard
            </NextLink>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsJoinOpen(true)}
              className="border-border bg-card/45 text-foreground/80 hover:bg-secondary hover:text-foreground"
            >
              Join Meeting
            </Button>
            <NextLink href="/sign-in">
              <Button size="sm" className="bg-primary hover:bg-primary/95 text-primary-foreground font-medium shadow-lg shadow-primary/20">
                Get Started
              </Button>
            </NextLink>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative flex-1 flex flex-col items-center justify-center text-center px-4 sm:px-6 lg:px-8 py-20 sm:py-32 max-w-5xl mx-auto">
        {/* Banner pill */}
        <div className="inline-flex items-center space-x-2 rounded-full border border-primary/30 bg-primary/5 px-4 py-1.5 text-xs text-primary mb-8 animate-pulse-slow">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Intelligent meeting automation is here</span>
        </div>

        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-foreground leading-[1.1] mb-6">
          Meetings, Transformed by{" "}
          <span className="bg-gradient-to-r from-primary via-emerald-500 to-teal-500 bg-clip-text text-transparent block sm:inline">
            AI Intelligence.
          </span>
        </h1>

        <p className="max-w-2xl text-lg sm:text-xl text-muted-foreground leading-relaxed mb-10">
          Conduct meeting calls with a built-in AI teammate. Detect decisions, automatically assign tasks, extract action items, and query past conversations with semantic memory.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center w-full max-w-sm">
          <NextLink href="/sign-up">
            <Button size="lg" className="w-full sm:w-auto bg-primary hover:bg-primary/95 text-primary-foreground font-semibold shadow-xl shadow-primary/10">
              Start Free Trial <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </NextLink>
          <Button
            variant="outline"
            size="lg"
            onClick={() => setIsJoinOpen(true)}
            className="w-full sm:w-auto border-border bg-card/30 text-foreground/80 hover:bg-secondary"
          >
            Join as Guest
          </Button>
        </div>

        {/* Dashboard Visualizer Placeholder */}
        <div className="mt-16 sm:mt-24 w-full border border-border/80 rounded-2xl bg-card/40 p-4 shadow-[0_0_50px_-12px_rgba(16,185,129,0.12)] relative overflow-hidden group">
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background via-background/80 to-transparent z-10" />
          <div className="aspect-[16/10] w-full rounded-xl border border-border bg-card/25 flex items-center justify-center relative overflow-hidden">
            {/* Visual simulation of Meeting Workspace */}
            <div className="absolute inset-x-0 top-0 h-11 border-b border-border bg-card/85 flex items-center justify-between px-4">
              <div className="flex space-x-2">
                <div className="w-3 h-3 rounded-full bg-secondary" />
                <div className="w-3 h-3 rounded-full bg-secondary" />
                <div className="w-3 h-3 rounded-full bg-secondary" />
              </div>
              <div className="text-xs text-muted-foreground font-medium">bolmeet.ai/join/weekly-sync-392</div>
              <div className="w-6" />
            </div>

            <div className="w-full h-full pt-11 grid grid-cols-3 gap-3 p-3">
              {/* Left Column: Video Grids */}
              <div className="col-span-2 grid grid-rows-2 gap-3">
                <div className="rounded-lg border border-border bg-card flex items-center justify-center relative overflow-hidden group-hover:border-primary/30 transition-colors">
                  <div className="text-muted-foreground font-medium text-xs flex items-center space-x-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse" />
                    <span>Sarah Jenkins (Host)</span>
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-card flex items-center justify-center relative overflow-hidden group-hover:border-primary/30 transition-colors">
                  <div className="text-muted-foreground font-medium text-xs flex items-center space-x-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-muted-foreground/35" />
                    <span>David K. (Guest)</span>
                  </div>
                </div>
              </div>

              {/* Right Column: AI Live feed panel */}
              <div className="rounded-lg border border-border bg-card p-3 flex flex-col space-y-3.5 text-left text-2xs overflow-hidden">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <span className="font-semibold text-primary flex items-center">
                    <Sparkles className="w-3 h-3 mr-1" /> BOLMEET COPILOT
                  </span>
                  <span className="text-[10px] text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">Active</span>
                </div>
                
                {/* AI Decisions */}
                <div className="space-y-1.5">
                  <div className="font-bold text-muted-foreground/50 uppercase tracking-wider text-[9px]">Decision Detected</div>
                  <div className="p-2 rounded bg-emerald-950/10 border border-emerald-900/20 text-emerald-400">
                    Switch primary frontend hosting platform to Vercel Enterprise starting next Friday.
                  </div>
                </div>

                {/* AI Action Items */}
                <div className="space-y-1.5">
                  <div className="font-bold text-muted-foreground/50 uppercase tracking-wider text-[9px]">Assigned Tasks</div>
                  <div className="space-y-1">
                    <div className="p-1.5 rounded bg-secondary border border-border text-foreground/80 flex items-start">
                      <ListTodo className="w-3.5 h-3.5 text-primary mr-1.5 shrink-0" />
                      <span>Prepare Vercel config (Assignee: Sarah J.)</span>
                    </div>
                    <div className="p-1.5 rounded bg-secondary border border-border text-foreground/80 flex items-start">
                      <ListTodo className="w-3.5 h-3.5 text-primary mr-1.5 shrink-0" />
                      <span>Sync Auth keys variables (Assignee: David K.)</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 sm:py-32 border-t border-border/60 relative">
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-24">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight mb-4">
            Everything your workspace needs for collaborative intelligence.
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg">
            Built as a modern, zero-config meeting intelligence environment optimized for high-velocity teams.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="rounded-xl border border-border bg-card/45 p-6 hover:border-border/80 hover:bg-secondary/20 transition-all duration-200 text-left">
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-4">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg text-foreground/90 mb-2">Gemini Agent Intelligence</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Powerful reasoning agents run over your meeting transcriptions in real-time, pulling key action items and summarizing contexts.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card/45 p-6 hover:border-border/80 hover:bg-secondary/20 transition-all duration-200 text-left">
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-4">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg text-foreground/90 mb-2">pgvector Semantic Memory</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Enables searching through historical meetings semantically. Ask your workspace AI questions like "What did we decide on authentication last month?"
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card/45 p-6 hover:border-border/80 hover:bg-secondary/20 transition-all duration-200 text-left">
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-4">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg text-foreground/90 mb-2">Clerk Workspace & Roles</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Full workspace-level organization structure, member invitations, custom roles management, and guest handling flows.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card/45 p-6 hover:border-border/80 hover:bg-secondary/20 transition-all duration-200 text-left">
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-4">
              <Video className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg text-foreground/90 mb-2">LiveKit Meeting Core</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Ultra-low latency audio/video infrastructure. Seamlessly join, screen share, and stream meeting components with ease.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card/45 py-12 text-sm text-muted-foreground">
        <div className="container max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between px-4 sm:px-6 lg:px-8 gap-4">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-foreground/80">BOLMEET AI</span>
            <span>© 2026. All rights reserved.</span>
          </div>
          <div className="flex space-x-6 text-muted-foreground hover:text-foreground">
            <a href="#" className="hover:text-foreground transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-foreground transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-foreground transition-colors">GitHub</a>
          </div>
        </div>
      </footer>

      {/* Dialog for Joining Meeting */}
      <Dialog isOpen={isJoinOpen} onClose={() => setIsJoinOpen(false)}>
        <form onSubmit={handleJoinMeeting}>
          <DialogHeader>
            <DialogTitle className="text-foreground">Join Meeting as Guest</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Enter the unique 6-character meeting code (e.g. 8XK29P) to join the meeting room instantly.
            </DialogDescription>
          </DialogHeader>

          <div className="my-6 text-left">
            <label htmlFor="meetingCode" className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Meeting Code / Slug
            </label>
            <Input
              id="meetingCode"
              placeholder="e.g. 8XK29P"
              value={meetingCode}
              onChange={(e) => setMeetingCode(e.target.value)}
              className="bg-secondary border-border text-foreground placeholder-muted-foreground/60 focus:ring-primary"
              required
              autoFocus
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsJoinOpen(false)}
              className="text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              Cancel
            </Button>
            <Button type="submit" className="bg-primary hover:bg-primary/95 text-primary-foreground">
              Continue to Room <ArrowUpRight className="w-4 h-4 ml-1.5" />
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
