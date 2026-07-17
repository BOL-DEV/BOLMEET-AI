"use client";

import * as React from "react";
import NextLink from "next/link";
import { Mail, Loader2, AlertCircle, Sparkles, CheckCircle2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Request failed.");
        return;
      }
      setSent(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-4 relative overflow-hidden font-sans">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-emerald-500/8 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-green-700 shadow-lg shadow-emerald-500/20 mb-4">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">Forgot password?</h1>
          <p className="text-sm text-zinc-400 mt-1">We'll send a reset link to your email</p>
        </div>

        <div className="bg-zinc-950/90 border border-zinc-800/60 rounded-2xl p-8 shadow-2xl backdrop-blur-xl">
          {sent ? (
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <CheckCircle2 className="w-14 h-14 text-emerald-500" />
              </div>
              <h2 className="text-lg font-bold text-white">Check your inbox</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                We sent a password reset link to <span className="text-zinc-200 font-medium">{email}</span>.
                If it doesn't arrive in a few minutes, check your spam folder.
              </p>
              <NextLink href="/login" className="inline-block mt-2 text-sm text-emerald-500 hover:text-emerald-400 font-medium transition-colors">
                Back to Sign In →
              </NextLink>
            </div>
          ) : (
            <>
              {error && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-950/30 border border-rose-900/40 mb-5">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-rose-300">{error}</p>
                </div>
              )}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="forgot-email" className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                    <input
                      id="forgot-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      required
                      disabled={isLoading}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800 text-zinc-200 text-sm placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600/50 transition-all disabled:opacity-50"
                    />
                  </div>
                </div>
                <button
                  id="forgot-submit-btn"
                  type="submit"
                  disabled={isLoading || !email}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending...</> : "Send Reset Link"}
                </button>
              </form>
              <p className="text-center text-xs text-zinc-600 mt-6">
                Remembered it?{" "}
                <NextLink href="/login" className="text-emerald-500 hover:text-emerald-400 font-medium">Back to Sign In</NextLink>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
