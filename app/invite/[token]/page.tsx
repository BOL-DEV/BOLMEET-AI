"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { signIn } from "next-auth/react";
import { Loader2, Check, AlertCircle, Sparkles, Users, Building2 } from "lucide-react";

function GitHubIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}

export default function InvitePage() {
  const params = useParams();
  const router = useRouter();
  const { data: session, status } = useSession();
  const token = params.token as string;

  type InviteData = {
    email: string;
    role: string;
    organization: { name: string; slug: string };
    invitedBy: { name: string; image?: string };
    expiresAt: string;
  };

  const [invite, setInvite] = React.useState<InviteData | null>(null);
  const [isLoadingInvite, setIsLoadingInvite] = React.useState(true);
  const [inviteError, setInviteError] = React.useState<string | null>(null);
  const [isAccepting, setIsAccepting] = React.useState(false);
  const [accepted, setAccepted] = React.useState(false);

  React.useEffect(() => {
    fetch(`/api/invite/${token}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setInviteError(data.error);
        } else {
          setInvite(data.invite);
        }
      })
      .catch(() => setInviteError("Failed to load invitation."))
      .finally(() => setIsLoadingInvite(false));
  }, [token]);

  const handleAccept = async () => {
    if (!session) return;
    setIsAccepting(true);
    try {
      const res = await fetch(`/api/invite/${token}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setInviteError(data.error);
        return;
      }
      setAccepted(true);
      setTimeout(() => router.push("/dashboard"), 2500);
    } catch {
      setInviteError("Failed to accept invitation.");
    } finally {
      setIsAccepting(false);
    }
  };

  if (isLoadingInvite) {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-4 relative overflow-hidden font-sans">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-emerald-500/8 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-green-700 shadow-lg shadow-emerald-500/20 mb-4">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <p className="text-xs text-zinc-500 font-medium uppercase tracking-widest">BOLMEET AI</p>
        </div>

        <div className="bg-zinc-950/90 border border-zinc-800/60 rounded-2xl p-8 shadow-2xl backdrop-blur-xl">
          {inviteError ? (
            <div className="text-center space-y-4">
              <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
              <h2 className="text-lg font-bold text-white">Invitation Error</h2>
              <p className="text-sm text-zinc-400">{inviteError}</p>
              <button onClick={() => router.push("/")} className="text-sm text-emerald-500 hover:text-emerald-400 font-medium">
                Go to Home →
              </button>
            </div>
          ) : accepted ? (
            <div className="text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-600 flex items-center justify-center mx-auto">
                <Check className="w-7 h-7 text-white" />
              </div>
              <h2 className="text-lg font-bold text-white">Welcome to {invite?.organization.name}!</h2>
              <p className="text-sm text-zinc-400">Redirecting to your dashboard...</p>
            </div>
          ) : invite ? (
            <div className="space-y-6">
              {/* Invite info */}
              <div className="text-center space-y-2">
                <div className="w-14 h-14 rounded-2xl bg-zinc-800 border border-zinc-700 flex items-center justify-center mx-auto mb-3">
                  <Building2 className="w-7 h-7 text-emerald-400" />
                </div>
                <h2 className="text-lg font-bold text-white">
                  You're invited to join <span className="text-emerald-400">{invite.organization.name}</span>
                </h2>
                <p className="text-xs text-zinc-500">
                  <span className="text-zinc-300 font-medium">{invite.invitedBy.name}</span> invited{" "}
                  <span className="text-zinc-300">{invite.email}</span> as a{" "}
                  <span className={`font-semibold ${invite.role === "ADMIN" ? "text-rose-400" : "text-emerald-400"}`}>
                    {invite.role}
                  </span>
                </p>
              </div>

              {status === "authenticated" ? (
                session.user?.email === invite.email ? (
                  <button
                    id="accept-invite-btn"
                    onClick={handleAccept}
                    disabled={isAccepting}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isAccepting ? <><Loader2 className="w-4 h-4 animate-spin" /> Accepting...</> : <><Users className="w-4 h-4" /> Accept Invitation</>}
                  </button>
                ) : (
                  <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-800/40 text-center space-y-2">
                    <AlertCircle className="w-5 h-5 text-amber-400 mx-auto" />
                    <p className="text-xs text-amber-300">
                      You're signed in as <span className="font-semibold">{session.user?.email}</span>,
                      but this invite was sent to <span className="font-semibold">{invite.email}</span>.
                    </p>
                    <p className="text-xs text-zinc-500">Please sign in with the correct account.</p>
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-zinc-500 text-center">Sign in or create an account to accept this invitation</p>
                  <button
                    onClick={() => signIn("google", { callbackUrl: `/invite/${token}` })}
                    className="flex items-center justify-center w-full gap-3 px-4 py-2.5 rounded-xl border border-zinc-700/60 bg-zinc-900/60 text-sm font-medium text-zinc-200 hover:bg-zinc-800/80 transition-all"
                  >
                    <GoogleIcon /> Continue with Google
                  </button>
                  <button
                    onClick={() => signIn("github", { callbackUrl: `/invite/${token}` })}
                    className="flex items-center justify-center w-full gap-3 px-4 py-2.5 rounded-xl border border-zinc-700/60 bg-zinc-900/60 text-sm font-medium text-zinc-200 hover:bg-zinc-800/80 transition-all"
                  >
                    <GitHubIcon /> Continue with GitHub
                  </button>
                  <button
                    onClick={() => router.push(`/login?callbackUrl=/invite/${token}`)}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg transition-all"
                  >
                    Sign In with Email
                  </button>
                  <div className="text-center">
                    <button
                      onClick={() => router.push(`/register?callbackUrl=/invite/${token}`)}
                      className="text-xs text-zinc-500 hover:text-zinc-400 transition-colors"
                    >
                      Don't have an account? <span className="text-emerald-500 font-medium">Create one →</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
