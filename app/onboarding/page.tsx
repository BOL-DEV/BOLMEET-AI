"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Building2, ArrowRight, Loader2, Check, AlertCircle, Sparkles, Copy, Users, Video } from "lucide-react";

type Step = "org" | "invite" | "done";

export default function OnboardingPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [step, setStep] = React.useState<Step>("org");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Org creation state
  const [orgName, setOrgName] = React.useState("");
  const [orgSlug, setOrgSlug] = React.useState("");
  const [createdOrgId, setCreatedOrgId] = React.useState<string | null>(null);
  const [populateDemo, setPopulateDemo] = React.useState(true);

  // Invite state
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<"ADMIN" | "MEMBER">("MEMBER");
  const [inviteLink, setInviteLink] = React.useState<string | null>(null);
  const [inviteCopied, setInviteCopied] = React.useState(false);
  const [isSendingInvite, setIsSendingInvite] = React.useState(false);
  const [inviteSuccess, setInviteSuccess] = React.useState(false);

  // Auto-generate slug from org name
  React.useEffect(() => {
    if (orgName) {
      setOrgSlug(
        orgName
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9\s-]/g, "")
          .replace(/\s+/g, "-")
          .replace(/-+/g, "-")
          .substring(0, 32)
      );
    }
  }, [orgName]);

  // Check if user already has an org
  React.useEffect(() => {
    if (status === "authenticated") {
      fetch("/api/organizations")
        .then((r) => r.json())
        .then((data) => {
          if (data.organizations?.length > 0) {
            router.replace("/dashboard");
          }
        })
        .catch(() => {});
    }
  }, [status]);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
      </div>
    );
  }

  if (status === "unauthenticated") {
    router.replace("/login");
    return null;
  }

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: orgName, slug: orgSlug, populateDemo }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create workspace.");
        return;
      }
      setCreatedOrgId(data.organization.id);
      setStep("invite");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendInvite = async (e: React.FormEvent, skipEmail = false) => {
    if (e) e.preventDefault();
    if (!createdOrgId) return;
    setIsSendingInvite(true);
    setError(null);
    try {
      const res = await fetch(`/api/organizations/${createdOrgId}/invite?skipEmail=${skipEmail}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate invite.");
        return;
      }
      setInviteLink(data.inviteLink);
      setInviteSuccess(true);
      if (skipEmail) {
        navigator.clipboard.writeText(data.inviteLink);
        setInviteCopied(true);
        setTimeout(() => setInviteCopied(false), 2000);
      } else {
        setInviteEmail("");
      }
    } catch {
      setError("Something went wrong.");
    } finally {
      setIsSendingInvite(false);
    }
  };

  const copyInviteLink = () => {
    if (!inviteLink) return;
    navigator.clipboard.writeText(inviteLink);
    setInviteCopied(true);
    setTimeout(() => setInviteCopied(false), 2000);
  };

  const steps = [
    { id: "org", label: "Create Workspace" },
    { id: "invite", label: "Invite Team" },
    { id: "done", label: "Get Started" },
  ];

  return (
    <div className="min-h-screen bg-[#09090b] flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-emerald-500/6 rounded-full blur-[140px] pointer-events-none" />

      <div className="w-full max-w-lg relative z-10">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-green-700 shadow-lg shadow-emerald-500/20 mb-4">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <p className="text-sm text-zinc-400">
            Welcome, <span className="text-zinc-200 font-medium">{session?.user?.name || "there"}</span> 👋
          </p>
        </div>

        {/* Progress steps */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {steps.map((s, i) => (
            <React.Fragment key={s.id}>
              <div className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  step === s.id
                    ? "bg-emerald-600 text-white"
                    : steps.findIndex((x) => x.id === step) > i
                    ? "bg-emerald-900/60 text-emerald-400"
                    : "bg-zinc-800 text-zinc-600"
                }`}>
                  {steps.findIndex((x) => x.id === step) > i ? <Check className="w-3 h-3" /> : i + 1}
                </div>
                <span className={`text-xs font-medium hidden sm:block ${step === s.id ? "text-zinc-200" : "text-zinc-600"}`}>
                  {s.label}
                </span>
              </div>
              {i < steps.length - 1 && (
                <div className={`h-px w-8 ${steps.findIndex((x) => x.id === step) > i ? "bg-emerald-700" : "bg-zinc-800"}`} />
              )}
            </React.Fragment>
          ))}
        </div>

        <div className="bg-zinc-950/90 border border-zinc-800/60 rounded-2xl p-8 shadow-2xl backdrop-blur-xl">
          {/* Error */}
          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-950/30 border border-rose-900/40 mb-5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <p className="text-xs text-rose-300">{error}</p>
            </div>
          )}

          {/* Step 1: Create Org */}
          {step === "org" && (
            <form onSubmit={handleCreateOrg} className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-white">Create your workspace</h2>
                <p className="text-xs text-zinc-500 mt-1">Your workspace is where your team manages meetings and AI insights.</p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="org-name" className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">Workspace Name</label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                  <input
                    id="org-name"
                    type="text"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="Stark Industries"
                    required
                    disabled={isLoading}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800 text-zinc-200 text-sm placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600/50 transition-all disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="org-slug" className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">Workspace URL</label>
                <div className="flex items-center gap-0 rounded-xl border border-zinc-800 bg-zinc-900/70 overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500/40 focus-within:border-emerald-600/50 transition-all">
                  <span className="px-3 py-2.5 text-xs text-zinc-600 bg-zinc-900/50 border-r border-zinc-800 shrink-0">bolmeet.ai/</span>
                  <input
                    id="org-slug"
                    type="text"
                    value={orgSlug}
                    onChange={(e) => setOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                    placeholder="stark-industries"
                    required
                    disabled={isLoading}
                    className="flex-1 px-3 py-2.5 bg-transparent text-zinc-200 text-sm placeholder-zinc-600 focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2.5 px-1 py-1 select-none">
                <input
                  id="populate-demo"
                  type="checkbox"
                  checked={populateDemo}
                  onChange={(e) => setPopulateDemo(e.target.checked)}
                  disabled={isLoading}
                  className="w-4 h-4 rounded border-zinc-800 bg-zinc-900 text-emerald-500 focus:ring-emerald-500 focus:ring-offset-zinc-950 transition-all cursor-pointer accent-emerald-500"
                />
                <label htmlFor="populate-demo" className="text-xs text-zinc-400 font-medium cursor-pointer">
                  Populate workspace with sample meetings and mock AI insights
                </label>
              </div>

              <button
                id="create-org-btn"
                type="submit"
                disabled={isLoading || !orgName || !orgSlug}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating...</> : <>Create Workspace <ArrowRight className="w-4 h-4" /></>}
              </button>
            </form>
          )}

          {/* Step 2: Invite */}
          {step === "invite" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-white">Invite your team</h2>
                <p className="text-xs text-zinc-500 mt-1">Send email invitations or copy the link to share manually.</p>
              </div>

              {inviteSuccess && inviteLink && (
                <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-800/40 space-y-3">
                  <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold">
                    <Check className="w-4 h-4" /> Invitation sent successfully!
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-2xs text-zinc-500 uppercase font-semibold tracking-wider">Invite Link (copy to share)</p>
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        value={inviteLink}
                        className="flex-1 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs font-mono focus:outline-none"
                      />
                      <button
                        onClick={copyInviteLink}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs text-zinc-300 font-medium transition-all"
                      >
                        {inviteCopied ? <><Check className="w-3.5 h-3.5 text-emerald-400" /> Copied!</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={(e) => handleSendInvite(e, false)} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="invite-email" className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">Email Address</label>
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                    <input
                      id="invite-email"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="colleague@company.com"
                      disabled={isSendingInvite}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800 text-zinc-200 text-sm placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600/50 transition-all disabled:opacity-50"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">Role</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as "ADMIN" | "MEMBER")}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800 text-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600/50 transition-all"
                  >
                    <option value="MEMBER">Member — Dashboard access</option>
                    <option value="ADMIN">Admin — Full control</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    id="send-invite-btn"
                    type="submit"
                    disabled={isSendingInvite || !inviteEmail}
                    className="py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white font-semibold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isSendingInvite ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending...</> : "Send Invitation"}
                  </button>

                  <button
                    id="generate-copy-btn"
                    type="button"
                    onClick={(e) => handleSendInvite(e, true)}
                    disabled={isSendingInvite || !inviteEmail}
                    className="py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-emerald-400 font-semibold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isSendingInvite ? <><Loader2 className="w-4 h-4 animate-spin" /> Copying...</> : "Copy Invite Link"}
                  </button>
                </div>
              </form>

              <button
                id="skip-invite-btn"
                onClick={() => setStep("done")}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2"
              >
                Continue to Dashboard <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Step 3: Done */}
          {step === "done" && (
            <div className="text-center space-y-6">
              <div className="flex flex-col items-center space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-700 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                  <Sparkles className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-xl font-bold text-white">You're all set!</h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Your BOLMEET AI workspace is ready. Start by creating your first meeting and let AI handle the rest.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 text-left">
                  <Video className="w-4 h-4 text-emerald-500 mb-2" />
                  <div className="text-xs font-semibold text-zinc-300">AI Transcription</div>
                  <div className="text-3xs text-zinc-600 mt-0.5">Real-time insights</div>
                </div>
                <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 text-left">
                  <Sparkles className="w-4 h-4 text-emerald-500 mb-2" />
                  <div className="text-xs font-semibold text-zinc-300">AI Memory</div>
                  <div className="text-3xs text-zinc-600 mt-0.5">Cross-meeting search</div>
                </div>
              </div>

              <button
                id="go-to-dashboard-btn"
                onClick={() => router.push("/dashboard")}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2"
              >
                Go to Dashboard <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
