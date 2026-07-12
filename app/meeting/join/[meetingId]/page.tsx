"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { Video, User, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function GuestJoinPage() {
  const params = useParams();
  const router = useRouter();
  const meetingId = params.meetingId as string;
  const [guestName, setGuestName] = React.useState("");

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (guestName.trim()) {
      // Direct redirect to the live meeting with the guest name as state query parameter
      router.push(`/meeting/${meetingId}?guestName=${encodeURIComponent(guestName.trim())}`);
    }
  };

  const formattedMeetingId = meetingId
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return (
    <div className="min-h-screen bg-[#07070a] text-zinc-100 flex flex-col items-center justify-center p-4 relative font-sans">
      {/* Background neon blur */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[450px] bg-indigo-500/10 rounded-full blur-[110px] pointer-events-none" />

      <div className="w-full max-w-md z-10 space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg mb-4">
            <Video className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Join Meeting</h1>
          <p className="text-sm text-zinc-400 mt-1">
            You are joining: <span className="text-zinc-200 font-semibold">{formattedMeetingId}</span>
          </p>
        </div>

        <Card className="bg-zinc-950/80 border-zinc-900 shadow-xl backdrop-blur-xl">
          <CardHeader className="p-6 pb-4">
            <CardTitle className="text-base font-semibold text-zinc-200">Guest Authorization</CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              No account required. Please provide a display name so participants can identify you.
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleJoin}>
            <CardContent className="p-6 pt-0 space-y-4">
              <div className="space-y-2">
                <label htmlFor="name" className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">
                  Your Full Name
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                    <User className="w-4 h-4 text-zinc-500" />
                  </span>
                  <Input
                    id="name"
                    type="text"
                    placeholder="e.g. David Stark"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="bg-zinc-900/60 border-zinc-800 text-zinc-250 pl-10 focus:ring-indigo-500 placeholder-zinc-600"
                    required
                    maxLength={32}
                    autoFocus
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-indigo-950/15 border border-indigo-900/30 text-indigo-300 text-3xs leading-relaxed flex items-start space-x-2">
                <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <span>
                  By joining, you will have access to the audio/video stream and the real-time AI transcript, decisions, and tasks panels. You will not have dashboard or settings access.
                </span>
              </div>
            </CardContent>

            <CardFooter className="p-6 pt-0 border-none">
              <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-lg shadow-indigo-600/15">
                Join Room <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </CardFooter>
          </form>
        </Card>

        <div className="text-center">
          <a
            href="/"
            className="text-xs text-zinc-500 hover:text-zinc-400 transition-colors"
          >
            Back to homepage
          </a>
        </div>
      </div>
    </div>
  );
}
