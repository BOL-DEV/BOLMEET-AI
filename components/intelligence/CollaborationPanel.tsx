"use client";

import * as React from "react";
import { 
  Mail, 
  Send, 
  MessageSquare, 
  FileText, 
  Copy, 
  Check, 
  RefreshCw, 
  Loader2, 
  AlertCircle,
  FileCheck,
  Palette,
  Link2,
  Unlink,
  ExternalLink,
  Info
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FollowUp {
  emailContent: string;
  slackContent: string;
  internalUpdate: string;
}

interface SlackIntegration {
  id: string;
  organizationId: string;
  type: string;
  status: string;
  configuration: {
    channel: string;
    webhookUrl?: string;
  };
}

interface CollaborationPanelProps {
  meetingId: string;
  organizationId?: string | null;
}

const TONES = [
  { value: "Professional", label: "Professional Tone" },
  { value: "Casual", label: "Casual & Friendly" },
  { value: "Direct", label: "Direct & Brief" },
  { value: "Urgent", label: "Action Needed / Urgent" }
];

export function CollaborationPanel({ meetingId, organizationId = null }: CollaborationPanelProps) {
  // Follow-up drafts state
  const [followUp, setFollowUp] = React.useState<FollowUp | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isRegenerating, setIsRegenerating] = React.useState(false);
  const [tone, setTone] = React.useState("Professional");
  
  // Format tab control: "team" | "slack" | "email"
  const [formatTab, setFormatTab] = React.useState<"team" | "slack" | "email">("team");
  const [copiedFormat, setCopiedFormat] = React.useState<string | null>(null);

  // Slack Integration states
  const [integration, setIntegration] = React.useState<SlackIntegration | null>(null);
  const [channelInput, setChannelInput] = React.useState("#general");
  const [webhookInput, setWebhookInput] = React.useState("");
  const [isConnecting, setIsConnecting] = React.useState(false);
  const [isSendingSlack, setIsSendingSlack] = React.useState(false);
  const [slackSuccessMsg, setSlackSuccessMsg] = React.useState<string | null>(null);

  const fetchFollowUp = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/meeting/followup?meetingId=${meetingId}`);
      if (!res.ok) {
        throw new Error("Failed to fetch collaboration drafts");
      }
      const data = await res.json();
      if (data.status === "success" && data.followUp) {
        setFollowUp({
          emailContent: data.followUp.emailContent,
          slackContent: data.followUp.slackContent,
          internalUpdate: data.followUp.internalUpdate,
        });
      } else if (data.status === "not_found") {
        setFollowUp(null);
      } else {
        throw new Error(data.error || "Failed to load drafts");
      }
    } catch (err: any) {
      console.error("[CollaborationPanel] Error loading drafts:", err);
      setErrorMsg(err.message || "An unexpected error occurred while loading drafts.");
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  const fetchSlackIntegration = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/integrations?organizationId=${organizationId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.status === "success" && data.integration) {
          setIntegration(data.integration);
          setChannelInput(data.integration.configuration.channel || "#general");
          setWebhookInput(data.integration.configuration.webhookUrl || "");
        } else {
          setIntegration(null);
        }
      }
    } catch (err) {
      console.error("[CollaborationPanel] Failed to load slack integration:", err);
    }
  }, [organizationId]);

  React.useEffect(() => {
    Promise.all([fetchFollowUp(), fetchSlackIntegration()]);
  }, [fetchFollowUp, fetchSlackIntegration]);

  const handleRegenerate = async () => {
    setIsRegenerating(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/meeting/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meetingId, tone }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to regenerate updates");
      }

      const data = await res.json();
      if (data.status === "success" && data.followUp) {
        setFollowUp({
          emailContent: data.followUp.emailContent,
          slackContent: data.followUp.slackContent,
          internalUpdate: data.followUp.internalUpdate,
        });
      }
    } catch (err: any) {
      console.error("[CollaborationPanel] Regeneration failed:", err);
      setErrorMsg(err.message || "Regeneration failed. Please try again.");
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleConnectSlack = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsConnecting(true);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId,
          defaultChannel: channelInput,
          webhookUrl: webhookInput || undefined
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to connect Slack");
      }

      const data = await res.json();
      if (data.status === "success" && data.integration) {
        setIntegration(data.integration);
      }
    } catch (err: any) {
      alert(err.message || "Slack connection failed");
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnectSlack = async () => {
    if (!confirm("Are you sure you want to disconnect your Slack integration?")) return;
    try {
      const res = await fetch(`/api/integrations?organizationId=${organizationId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setIntegration(null);
        setWebhookInput("");
        setChannelInput("#general");
      }
    } catch (err) {
      alert("Failed to disconnect Slack workspace");
    }
  };

  const handleSendToSlack = async () => {
    setIsSendingSlack(true);
    setSlackSuccessMsg(null);
    try {
      const res = await fetch("/api/meeting/slack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meetingId }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to send update to Slack");
      }

      const data = await res.json();
      if (data.status === "success") {
        setSlackSuccessMsg(
          data.isMock
            ? `[MOCK MODE] Summary dispatched successfully to ${data.channel}. Check your server logs!`
            : `Live meeting summary posted successfully to Slack channel: ${data.channel}!`
        );
      }
    } catch (err: any) {
      alert(err.message || "Failed to send to Slack");
    } finally {
      setIsSendingSlack(false);
    }
  };

  const handleCopy = async (text: string, formatName: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFormat(formatName);
      setTimeout(() => setCopiedFormat(null), 2000);
    } catch (err) {
      console.error("[CollaborationPanel] Copy failed:", err);
    }
  };

  if (loading) {
    return (
      <div className="w-full flex flex-col items-center justify-center min-h-[300px] text-center space-y-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-xs text-muted-foreground animate-pulse">Compiling post-meeting collaboration layer...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="w-full max-w-md mx-auto py-8 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-destructive/80 mx-auto" />
        <p className="text-xs text-muted-foreground">{errorMsg}</p>
        <button 
          onClick={fetchFollowUp} 
          className="text-xs font-semibold text-primary hover:underline flex items-center justify-center space-x-1.5 mx-auto"
        >
          <span>Retry loading workspace</span>
        </button>
      </div>
    );
  }

  const activeContent = !followUp 
    ? "" 
    : formatTab === "team" 
    ? followUp.internalUpdate 
    : formatTab === "slack" 
    ? followUp.slackContent 
    : followUp.emailContent;

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-200 text-left">
      {/* Title block */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border/30 pb-3 gap-4">
        <div className="space-y-1">
          <CardTitle className="text-sm font-bold flex items-center space-x-2 text-foreground/90">
            <Send className="w-4.5 h-4.5 text-primary" />
            <span>Collaboration Workspace</span>
          </CardTitle>
          <CardDescription className="text-4xs uppercase tracking-widest font-semibold text-muted-foreground/60">
            Dispatch summaries and align team updates directly
          </CardDescription>
        </div>

        {/* Tone and regenerate tools */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-1.5 bg-secondary/80 border border-border/50 px-2 py-1 rounded">
            <Palette className="w-3.5 h-3.5 text-muted-foreground/60" />
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              disabled={isRegenerating}
              className="bg-transparent text-xs font-semibold text-foreground/80 outline-none border-none cursor-pointer pr-1"
            >
              {TONES.map((t) => (
                <option key={t.value} value={t.value} className="bg-card text-foreground">
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <Button
            onClick={handleRegenerate}
            disabled={isRegenerating}
            className="h-7 text-3xs px-2.5 bg-primary hover:bg-primary/95 text-primary-foreground font-bold shadow flex items-center space-x-1"
          >
            {isRegenerating ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <RefreshCw className="w-3 h-3" />
            )}
            <span>{isRegenerating ? "Regenerating..." : "Regenerate"}</span>
          </Button>
        </div>
      </div>

      {/* Grid: Left - Slack config & status | Right - Text drafts preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Slack Connection Console */}
        <div className="space-y-4">
          <Card className="border border-border/60 bg-card/25 shadow-sm">
            <CardHeader className="p-4 border-b border-border/20">
              <CardTitle className="text-xs font-bold flex items-center space-x-2">
                <MessageSquare className="w-4 h-4 text-primary" />
                <span>Slack Workspace Integration</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              {integration ? (
                // CONNECTED STATE
                <div className="space-y-4 text-xs">
                  <div className="p-3 rounded-lg border border-emerald-500/25 bg-emerald-500/5 text-emerald-400 space-y-1">
                    <div className="font-bold flex items-center">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 mr-2 animate-pulse" />
                      Slack Connected
                    </div>
                    <p className="text-[10px] text-muted-foreground/90">
                      Channel: <span className="font-mono bg-secondary px-1 py-0.5 rounded text-foreground/80">{integration.configuration.channel}</span>
                    </p>
                    <p className="text-[9px] text-muted-foreground/75 leading-relaxed pt-0.5">
                      {integration.configuration.webhookUrl 
                        ? "🚀 Live Webhook mode is active." 
                        : "🚧 Mock mode active (logs summary to console)."}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={handleSendToSlack}
                      disabled={isSendingSlack}
                      className="flex-1 text-xs font-semibold bg-primary hover:bg-primary/95 text-primary-foreground shadow flex items-center justify-center space-x-1.5"
                    >
                      {isSendingSlack ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>{isSendingSlack ? "Dispatching..." : "Send to Slack"}</span>
                    </Button>

                    <Button
                      onClick={handleDisconnectSlack}
                      variant="outline"
                      className="border-border text-foreground hover:bg-secondary flex items-center justify-center p-2 shrink-0"
                      title="Disconnect integration"
                    >
                      <Unlink className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                // CONNECT/FORM STATE
                <form onSubmit={handleConnectSlack} className="space-y-3.5 text-xs text-left">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Default Channel
                    </label>
                    <input
                      type="text"
                      value={channelInput}
                      onChange={(e) => setChannelInput(e.target.value)}
                      placeholder="#general"
                      required
                      className="w-full text-xs bg-secondary/50 border border-border/80 p-2 rounded outline-none focus:border-primary text-foreground"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                      <span>Slack Incoming Webhook URL</span>
                      <span className="text-[9px] font-normal lowercase italic text-muted-foreground/60">Optional (Mock if empty)</span>
                    </label>
                    <input
                      type="url"
                      value={webhookInput}
                      onChange={(e) => setWebhookInput(e.target.value)}
                      placeholder="https://hooks.slack.com/services/..."
                      className="w-full text-xs bg-secondary/50 border border-border/80 p-2 rounded outline-none focus:border-primary text-foreground"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={isConnecting}
                    className="w-full text-xs font-semibold bg-primary hover:bg-primary/95 text-primary-foreground shadow flex items-center justify-center space-x-1.5"
                  >
                    {isConnecting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Link2 className="w-3.5 h-3.5" />
                    )}
                    <span>{isConnecting ? "Connecting..." : "Connect Slack Workspace"}</span>
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Success / Info Alerts */}
          {slackSuccessMsg && (
            <div className="p-3 bg-primary/10 border border-primary/25 rounded-lg text-xs text-primary leading-relaxed text-left flex items-start space-x-2 animate-in fade-in duration-200">
              <Info className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{slackSuccessMsg}</span>
            </div>
          )}
        </div>

        {/* Generated Drafts Preview Panels */}
        <div className="lg:col-span-2 space-y-4">
          {!followUp ? (
            <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl bg-card/20 text-center text-muted-foreground/60">
              <FileCheck className="w-10 h-10 mb-2 text-muted-foreground/35 stroke-1" />
              <span className="text-xs font-semibold">No collaboration drafts generated</span>
              <p className="text-[10px] mt-1 max-w-[280px] leading-relaxed">
                Rebuild or regenerate the meeting summary report to trigger post-meeting collaborations.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Format selection sub-tabs */}
              <div className="flex border-b border-border/20 space-x-4 pb-2 text-xs font-bold tracking-wide">
                <button
                  onClick={() => setFormatTab("team")}
                  className={cn(
                    "pb-2 border-b-2 flex items-center gap-1.5 transition-colors outline-none",
                    formatTab === "team"
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <FileText className="w-4 h-4" />
                  <span>Team Update</span>
                </button>
                <button
                  onClick={() => setFormatTab("slack")}
                  className={cn(
                    "pb-2 border-b-2 flex items-center gap-1.5 transition-colors outline-none",
                    formatTab === "slack"
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Slack Preview</span>
                </button>
                <button
                  onClick={() => setFormatTab("email")}
                  className={cn(
                    "pb-2 border-b-2 flex items-center gap-1.5 transition-colors outline-none",
                    formatTab === "email"
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Mail className="w-4 h-4" />
                  <span>Email Summary</span>
                </button>
              </div>

              {/* Code viewer card */}
              <Card className="bg-card/45 border-border/80 shadow relative overflow-hidden group">
                {/* Copy button */}
                <div className="absolute top-4 right-4 z-10">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopy(activeContent, formatTab)}
                    className="h-7 px-2 bg-card border-border hover:bg-secondary text-foreground/80 flex items-center space-x-1.5"
                  >
                    {copiedFormat === formatTab ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-[10px] font-bold text-emerald-500">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span className="text-[10px] font-semibold">Copy Draft</span>
                      </>
                    )}
                  </Button>
                </div>

                <CardContent className="p-5 pt-12 sm:p-5">
                  <pre className="text-xs font-sans text-foreground/90 whitespace-pre-wrap leading-relaxed max-w-none text-left select-text bg-transparent pr-8">
                    {activeContent}
                  </pre>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
