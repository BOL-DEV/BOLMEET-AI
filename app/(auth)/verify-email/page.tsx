"use client";

import * as React from "react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, AlertCircle, Sparkles } from "lucide-react";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const email = searchParams.get("email");

  const [status, setStatus] = React.useState<"loading" | "success" | "error" | "idle">(
    token ? "loading" : "idle"
  );
  const [message, setMessage] = React.useState<string>("");

  React.useEffect(() => {
    if (!token) return;

    let cancelled = false;

    const verifyEmail = async () => {
      try {
        const res = await fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`);
        const data = await res.json();

        if (cancelled) return;

        if (!res.ok) {
          setStatus("error");
          setMessage(data.error || "Verification failed.");
          return;
        }

        setStatus("success");
        setMessage(data.message || "Your email has been verified.");
      } catch {
        if (!cancelled) {
          setStatus("error");
          setMessage("Something went wrong. Please try again.");
        }
      }
    };

    void verifyEmail();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const backToLoginHref = email ? `/login?email=${encodeURIComponent(email)}` : "/login";

  return (
    <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-4 relative overflow-hidden font-sans">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-emerald-500/8 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-green-700 shadow-lg shadow-emerald-500/20 mb-4">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">Verify your email</h1>
          <p className="text-sm text-zinc-400 mt-1">Finish activating your BOLMEET AI account</p>
        </div>

        <div className="bg-zinc-950/90 border border-zinc-800/60 rounded-2xl p-8 shadow-2xl backdrop-blur-xl text-center">
          {status === "loading" && (
            <div className="space-y-4">
              <Loader2 className="w-14 h-14 text-emerald-500 animate-spin mx-auto" />
              <h2 className="text-lg font-bold text-white">Verifying your email</h2>
              <p className="text-sm text-zinc-400">Please wait while we confirm your account.</p>
            </div>
          )}

          {status === "success" && (
            <div className="space-y-4">
              <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
              <h2 className="text-lg font-bold text-white">Email verified</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">{message}</p>
              <div className="flex flex-col gap-3 pt-2">
                <NextLink href="/complete-profile" className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors">
                  Continue setup
                </NextLink>
                <NextLink href={backToLoginHref} className="text-sm text-emerald-500 hover:text-emerald-400 font-medium transition-colors">
                  Back to Sign In
                </NextLink>
              </div>
            </div>
          )}

          {status === "error" && (
            <div className="space-y-4">
              <AlertCircle className="w-14 h-14 text-rose-500 mx-auto" />
              <h2 className="text-lg font-bold text-white">Verification failed</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">{message}</p>
              <NextLink href={backToLoginHref} className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors">
                Back to Sign In
              </NextLink>
            </div>
          )}

          {status === "idle" && !token && (
            <div className="space-y-4">
              <AlertCircle className="w-14 h-14 text-rose-500 mx-auto" />
              <h2 className="text-lg font-bold text-white">Check your inbox</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {email
                  ? `We sent a verification link to ${email}. Open the email to finish creating your account.`
                  : "We sent a verification link to your email. Open the email to finish creating your account."}
              </p>
              <NextLink href={backToLoginHref} className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors">
                Back to Sign In
              </NextLink>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <React.Suspense fallback={
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
      </div>
    }>
      <VerifyEmailContent />
    </React.Suspense>
  );
}