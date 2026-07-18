"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Users, Mail, ShieldAlert, Plus, Check, ShieldCheck, Copy,
  Loader2, Link2, Trash2, Clock, AlertCircle
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Member {
  id: string;
  userId: string;
  role: "ADMIN" | "MEMBER";
  user: { id: string; name: string | null; email: string; image: string | null };
}

interface Invite {
  id: string;
  email: string;
  role: "ADMIN" | "MEMBER";
  createdAt: string;
  expiresAt: string;
}

export default function SettingsPage() {
  const { data: session } = useSession();

  const queryClient = useQueryClient();

  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<"ADMIN" | "MEMBER">("MEMBER");
  const [isInviting, setIsInviting] = React.useState(false);
  const [inviteSuccess, setInviteSuccess] = React.useState(false);
  const [inviteLink, setInviteLink] = React.useState<string | null>(null);
  const [isCopied, setIsCopied] = React.useState(false);
  const [inviteError, setInviteError] = React.useState<string | null>(null);

  // 1. Fetch organization details
  const { data: orgData, isLoading: orgLoading } = useQuery({
    queryKey: ["settingsOrg"],
    queryFn: async () => {
      const orgsRes = await fetch("/api/organizations");
      if (!orgsRes.ok) throw new Error("Failed to load organization");
      const orgsData = await orgsRes.json();
      return orgsData.organizations?.[0] || null;
    },
    enabled: !!session,
  });

  const orgId = orgData?.id || null;
  const orgName = orgData?.name || "";
  const userRole = orgData?.role || "MEMBER";

  // 2. Fetch members list
  const { data: membersData, isLoading: membersLoading } = useQuery({
    queryKey: ["settingsMembers", orgId],
    queryFn: async () => {
      const res = await fetch(`/api/organizations/${orgId}/members`);
      if (!res.ok) throw new Error("Failed to load members");
      return res.json();
    },
    enabled: !!orgId,
  });

  // 3. Fetch invites list
  const { data: invitesData, isLoading: invitesLoading } = useQuery({
    queryKey: ["settingsInvites", orgId],
    queryFn: async () => {
      const res = await fetch(`/api/organizations/${orgId}/invite`);
      if (!res.ok) throw new Error("Failed to load invites");
      return res.json();
    },
    enabled: !!orgId,
  });

  const members: Member[] = membersData?.members || [];
  const invites: Invite[] = invitesData?.invites || [];
  const isLoading = orgLoading || (!!orgId && (membersLoading || invitesLoading));

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !inviteEmail.trim()) return;
    setIsInviting(true);
    setInviteError(null);
    setInviteSuccess(false);
    setInviteLink(null);

    try {
      const res = await fetch(`/api/organizations/${orgId}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInviteError(data.error || "Failed to send invite.");
        return;
      }
      setInviteLink(data.inviteLink);
      setInviteSuccess(true);
      setInviteEmail("");
      
      // Invalidate invites query to refresh list
      queryClient.invalidateQueries({ queryKey: ["settingsInvites", orgId] });
    } catch {
      setInviteError("Something went wrong. Please try again.");
    } finally {
      setIsInviting(false);
    }
  };

  const copyLink = () => {
    if (!inviteLink) return;
    navigator.clipboard.writeText(inviteLink);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleCancelInvite = async (inviteId: string) => {
    if (!orgId) return;
    if (!confirm("Are you sure you want to cancel this invitation?")) return;
    try {
      const res = await fetch(`/api/organizations/${orgId}/invite?id=${inviteId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ["settingsInvites", orgId] });
      } else {
        const data = await res.json();
        alert(data.error || "Failed to cancel invitation.");
      }
    } catch (err) {
      console.error("[Settings] Cancel invite failed:", err);
      alert("Failed to cancel invitation.");
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (!orgId) return;
    if (!confirm("Remove this member from the workspace?")) return;
    try {
      const res = await fetch(`/api/organizations/${orgId}/members?userId=${userId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ["settingsMembers", orgId] });
      }
    } catch (err) {
      console.error("[Settings] Remove member failed:", err);
    }
  };

  const isAdmin = userRole === "ADMIN";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-200">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Workspace Settings</h1>
        <p className="text-zinc-400 text-sm mt-1">
          Manage <span className="text-zinc-200 font-medium">{orgName}</span> — organization members, invitations, and access controls.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Side: Invite Form */}
        <div className="md:col-span-1 space-y-4">
          {isAdmin ? (
            <Card className="bg-zinc-950 border-zinc-900/60 p-5 space-y-4">
              <div className="flex items-center space-x-2.5 text-zinc-200 font-semibold text-sm">
                <Mail className="w-4 h-4 text-primary" />
                <span>Invite New Member</span>
              </div>

              {/* Error */}
              {inviteError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/30 border border-rose-900/40">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-rose-300">{inviteError}</p>
                </div>
              )}

              {/* Success + Invite Link */}
              {inviteSuccess && inviteLink && (
                <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-800/40 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold">
                    <Check className="w-3.5 h-3.5" /> Invitation sent!
                  </div>
                  <div className="space-y-1">
                    <p className="text-2xs text-zinc-500 uppercase font-semibold tracking-wider">Copy Invite Link</p>
                    <div className="flex items-center gap-1.5">
                      <div className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800">
                        <p className="text-3xs text-zinc-400 font-mono truncate">{inviteLink}</p>
                      </div>
                      <button
                        id="copy-invite-link-btn"
                        onClick={copyLink}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs text-zinc-300 font-medium transition-all shrink-0"
                      >
                        {isCopied ? <><Check className="w-3 h-3 text-emerald-400" /> Copied</> : <><Copy className="w-3 h-3" /> Copy</>}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleInvite} className="space-y-3">
                <div className="space-y-1.5">
                  <label className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-600" />
                    <input
                      id="settings-invite-email"
                      type="email"
                      placeholder="name@company.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 text-sm placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600/50 transition-all"
                      required
                      disabled={isInviting}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">Workspace Role</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as "ADMIN" | "MEMBER")}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-800 bg-zinc-900 text-sm text-zinc-300 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    disabled={isInviting}
                  >
                    <option value="MEMBER">Member</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>

                <button
                  id="send-invite-settings-btn"
                  type="submit"
                  disabled={isInviting || !inviteEmail}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-primary hover:bg-primary/90 text-white text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isInviting ? (
                    <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Sending...</>
                  ) : (
                    <><Plus className="w-3.5 h-3.5" /> Send Invitation</>
                  )}
                </button>
              </form>
            </Card>
          ) : (
            <Card className="bg-zinc-950 border-zinc-900/60 p-5">
              <p className="text-xs text-zinc-500">Only admins can invite new members.</p>
            </Card>
          )}

          {/* Pending Invites */}
          {isAdmin && invites.length > 0 && (
            <Card className="bg-zinc-950 border-zinc-900/60 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-300">
                <Clock className="w-4 h-4 text-amber-400" /> Pending Invites
              </div>
              <div className="space-y-2">
                {invites.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between py-1.5 border-b border-zinc-900 last:border-0">
                    <div className="min-w-0 flex-1 mr-2 text-left">
                      <div className="text-xs text-zinc-300 font-medium truncate" title={inv.email}>{inv.email}</div>
                      <div className="text-3xs text-zinc-600 truncate">
                        {inv.role} · expires {new Date(inv.expiresAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded text-3xs bg-amber-500/10 border border-amber-500/20 text-amber-400 font-semibold">
                        PENDING
                      </span>
                      <button
                        onClick={() => handleCancelInvite(inv.id)}
                        className="p-1 rounded text-zinc-700 hover:text-rose-400 hover:bg-rose-950/30 transition-all shrink-0"
                        title="Cancel invitation"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Right Side: Member list */}
        <div className="md:col-span-2">
          <Card className="bg-zinc-950 border-zinc-900/60 overflow-hidden">
            <CardHeader className="border-b border-zinc-900/80 px-6 py-4">
              <div className="flex items-center space-x-2.5">
                <Users className="w-4 h-4 text-primary" />
                <CardTitle className="text-zinc-200 text-sm font-bold">Organization Directory</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-zinc-900">
                {members.map((member) => {
                  const isSelf = member.userId === session?.user?.id;
                  const initials = (member.user.name || "?").split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();

                  return (
                    <div key={member.id} className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-600 to-green-700 flex items-center justify-center text-white text-xs font-bold shrink-0">
                          {member.user.image ? (
                            <img src={member.user.image} alt="" className="w-8 h-8 rounded-full object-cover" />
                          ) : initials}
                        </div>
                        <div className="space-y-0.5 text-left">
                          <div className="flex items-center space-x-2">
                            <span className="font-medium text-zinc-200 text-sm">{member.user.name || "Unknown"}</span>
                            {isSelf && (
                              <span className="px-1.5 py-0.2 rounded text-3xs bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-semibold">YOU</span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-500">{member.user.email}</div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <span className={`inline-flex items-center text-3xs font-semibold px-2 py-0.5 rounded border ${
                          member.role === "ADMIN"
                            ? "bg-rose-950/20 border-rose-900/50 text-rose-400"
                            : "bg-primary/10 border-primary/20 text-primary"
                        }`}>
                          {member.role === "ADMIN" ? <ShieldAlert className="w-3 h-3 mr-1 shrink-0" /> : <ShieldCheck className="w-3 h-3 mr-1 shrink-0" />}
                          {member.role}
                        </span>

                        {isAdmin && !isSelf && (
                          <button
                            onClick={() => handleRemoveMember(member.userId)}
                            className="p-1 rounded text-zinc-700 hover:text-rose-400 hover:bg-rose-950/30 transition-all"
                            title="Remove member"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
