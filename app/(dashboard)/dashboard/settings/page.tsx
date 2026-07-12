"use client";

import * as React from "react";
import { Users, Mail, ShieldAlert, Plus, Check, ShieldCheck } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Member {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MEMBER";
  status: "ACTIVE" | "PENDING";
}

const initialMembers: Member[] = [
  { id: "u-1", name: "Sarah Jenkins", email: "sarah@stark.com", role: "ADMIN", status: "ACTIVE" },
  { id: "u-2", name: "Tony Stark", email: "tony@stark.com", role: "ADMIN", status: "ACTIVE" },
  { id: "u-3", name: "Bruce Banner", email: "bruce@stark.com", role: "MEMBER", status: "ACTIVE" },
  { id: "u-4", name: "Natasha Romanoff", email: "natasha@stark.com", role: "MEMBER", status: "PENDING" },
];

export default function SettingsPage() {
  const [members, setMembers] = React.useState<Member[]>(initialMembers);
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<"ADMIN" | "MEMBER">("MEMBER");
  const [isSuccess, setIsSuccess] = React.useState(false);

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    const newMember: Member = {
      id: `u-${Date.now()}`,
      name: inviteEmail.substring(0, inviteEmail.indexOf("@")) || "New Member",
      email: inviteEmail.trim(),
      role: inviteRole,
      status: "PENDING",
    };

    setMembers([...members, newMember]);
    setInviteEmail("");
    setIsSuccess(true);
    setTimeout(() => setIsSuccess(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-200">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Workspace Settings</h1>
        <p className="text-zinc-400 text-sm">Manage Stark Industries organization workspace members, invitations, and access controls.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Side: Forms */}
        <div className="md:col-span-1 space-y-6">
          <Card className="bg-zinc-950 border-zinc-900/60 p-5 space-y-4">
            <div className="flex items-center space-x-2.5 text-zinc-200 font-semibold text-sm">
              <Mail className="w-4 h-4 text-indigo-400" />
              <span>Invite New Member</span>
            </div>

            <form onSubmit={handleInvite} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">Email Address</label>
                <Input
                  type="email"
                  placeholder="name@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="bg-zinc-900 border-zinc-800 text-zinc-250 placeholder-zinc-600 focus:ring-indigo-500"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-2xs font-semibold text-zinc-500 uppercase tracking-wider">Workspace Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as "ADMIN" | "MEMBER")}
                  className="flex h-9 w-full rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1 text-sm shadow-sm transition-colors text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="MEMBER">Member (Dashboard View/Create)</option>
                  <option value="ADMIN">Admin (Full Control)</option>
                </select>
              </div>

              <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium">
                {isSuccess ? (
                  <span className="flex items-center justify-center text-emerald-400">
                    <Check className="w-4 h-4 mr-1.5" /> Invited Successfully
                  </span>
                ) : (
                  <span className="flex items-center justify-center">
                    <Plus className="w-4 h-4 mr-1.5" /> Send Invitation
                  </span>
                )}
              </Button>
            </form>
          </Card>
        </div>

        {/* Right Side: Member list */}
        <div className="md:col-span-2 space-y-6">
          <Card className="bg-zinc-950 border-zinc-900/60 overflow-hidden">
            <CardHeader className="border-b border-zinc-900/80 px-6 py-4">
              <div className="flex items-center space-x-2.5">
                <Users className="w-4 h-4 text-indigo-400" />
                <CardTitle className="text-zinc-200 text-sm font-bold">Organization Directory</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-zinc-900">
                {members.map((member) => (
                  <div key={member.id} className="p-4 flex items-center justify-between">
                    <div className="space-y-0.5 text-left">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium text-zinc-250 text-sm">{member.name}</span>
                        {member.status === "PENDING" && (
                          <span className="px-1.5 py-0.2 rounded text-3xs bg-amber-500/10 border border-amber-500/20 text-amber-400 font-semibold">
                            PENDING
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-zinc-500">{member.email}</div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <span className={`inline-flex items-center text-3xs font-semibold px-2 py-0.5 rounded border ${
                        member.role === "ADMIN" 
                          ? "bg-rose-950/20 border-rose-900/50 text-rose-400" 
                          : "bg-indigo-950/20 border-indigo-900/50 text-indigo-400"
                      }`}>
                        {member.role === "ADMIN" ? (
                          <ShieldAlert className="w-3 h-3 mr-1 shrink-0" />
                        ) : (
                          <ShieldCheck className="w-3 h-3 mr-1 shrink-0" />
                        )}
                        {member.role}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
