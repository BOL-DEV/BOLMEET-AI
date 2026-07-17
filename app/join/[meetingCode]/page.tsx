"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Video, User, ArrowRight, Sparkles, Loader2, ShieldAlert } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { joinMeetingAction } from "@/features/meetings/actions";

export default function JoinMeetingPage() {
  const params = useParams();
  const router = useRouter();
  const meetingCode = params.meetingCode as string;
  
  const { data: session, status } = useSession();
  const isSignedIn = status === "authenticated";
  const [guestName, setGuestName] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Auto-join if authenticated
  React.useEffect(() => {
    if (status !== "loading" && isSignedIn) {
      handleAutoJoin();
    }
  }, [status, isSignedIn]);

  const handleAutoJoin = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await joinMeetingAction(meetingCode);
      if (res.success && res.meeting && res.participant) {
        router.push(`/meeting/${res.meeting.id}?participantId=${res.participant.id}`);
      } else {
        setErrorMsg(res.error || "An unknown error occurred while joining.");
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("Failed to connect to database server.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) return;

    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await joinMeetingAction(meetingCode, guestName.trim());
      if (res.success && res.meeting && res.participant) {
        router.push(
          `/meeting/${res.meeting.id}?guestName=${encodeURIComponent(guestName.trim())}&participantId=${res.participant.id}`
        );
      } else {
        setErrorMsg(res.error || "An unknown error occurred.");
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("Failed to connect to database server.");
    } finally {
      setIsLoading(false);
    }
  };

  if (status === "loading" || (isSignedIn && isLoading)) {
    return (
      <div className="min-h-screen bg-[#07070a] text-zinc-100 flex flex-col items-center justify-center font-sans">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        <span className="text-xs text-zinc-500 mt-3">Establishing secure gateway connection...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07070a] text-zinc-100 flex flex-col items-center justify-center p-4 relative font-sans">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md z-10 space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg mb-4 animate-pulse-slow">
            <Video className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Join Meeting</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Meeting Code: <span className="text-zinc-200 font-mono bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">{meetingCode}</span>
          </p>
        </div>

        {errorMsg ? (
          <Card className="bg-zinc-950/80 border-rose-900/40 shadow-xl backdrop-blur-xl">
            <CardHeader className="p-6 pb-2 flex flex-col items-center text-center space-y-2">
              <ShieldAlert className="w-10 h-10 text-rose-500" />
              <CardTitle className="text-base font-semibold text-rose-400">Join Access Denied</CardTitle>
            </CardHeader>
            <CardContent className="p-6 text-center">
              <p className="text-xs text-zinc-400 leading-normal">{errorMsg}</p>
            </CardContent>
            <CardFooter className="p-6 pt-0 flex justify-center">
              <Button onClick={() => window.location.reload()} className="bg-zinc-900 border border-zinc-850 hover:bg-zinc-800 text-zinc-300">
                Try Again
              </Button>
            </CardFooter>
          </Card>
        ) : (
          <Card className="bg-zinc-950/80 border-zinc-900 shadow-xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200">
            <CardHeader className="p-6 pb-4">
              <CardTitle className="text-base font-semibold text-zinc-200">Guest Credentials</CardTitle>
              <CardDescription className="text-xs text-zinc-500">
                You are currently not signed in. Please enter a temporary display name to join.
              </CardDescription>
            </CardHeader>

            <form onSubmit={handleGuestSubmit}>
              <CardContent className="p-6 pt-0 space-y-4">
                <div className="space-y-2">
                  <label htmlFor="name" className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">
                    Display Name
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                      <User className="w-4 h-4 text-zinc-500" />
                    </span>
                    <Input
                      id="name"
                      type="text"
                      placeholder="e.g. Tony Stark"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="bg-zinc-900/60 border-zinc-800 text-zinc-250 pl-10 focus:ring-indigo-500 placeholder-zinc-650"
                      required
                      maxLength={32}
                      disabled={isLoading}
                      autoFocus
                    />
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-indigo-950/15 border border-indigo-900/35 text-indigo-300 text-3xs leading-relaxed flex items-start space-x-2">
                  <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5 animate-pulse" />
                  <span>
                    Workspace guests can speak and view screen shares. They do not have access to directory databases or dashboard histories.
                  </span>
                </div>
              </CardContent>

              <CardFooter className="p-6 pt-0 border-none">
                <Button 
                  type="submit" 
                  disabled={isLoading || !guestName.trim()} 
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-lg hover:shadow-indigo-600/15"
                >
                  {isLoading ? (
                    <span className="flex items-center"><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Connecting...</span>
                  ) : (
                    <span className="flex items-center">Join Meeting Room <ArrowRight className="w-4 h-4 ml-1.5" /></span>
                  )}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}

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
