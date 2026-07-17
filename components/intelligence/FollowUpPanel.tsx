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
  Palette
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FollowUp {
  emailContent: string;
  slackContent: string;
  internalUpdate: string;
}

interface FollowUpPanelProps {
  meetingId: string;
}

const TONES = [
  { value: "Professional", label: "Professional" },
  { value: "Casual", label: "Casual & Friendly" },
  { value: "Direct", label: "Direct & Brief" },
  { value: "Urgent", label: "Action Needed / Urgent" }
];

export function FollowUpPanel({ meetingId }: FollowUpPanelProps) {
  const [followUp, setFollowUp] = React.useState<FollowUp | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isRegenerating, setIsRegenerating] = React.useState(false);
  const [tone, setTone] = React.useState("Professional");
  
  // Format tab control
  const [formatTab, setFormatTab] = React.useState<"email" | "slack" | "internal">("email");

  // Copy success indicator states
  const [copiedFormat, setCopiedFormat] = React.useState<string | null>(null);

  const fetchFollowUp = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/meeting/followup?meetingId=${meetingId}`);
      if (!res.ok) {
        throw new Error("Failed to fetch follow-ups");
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
        throw new Error(data.error || "Failed to load follow-ups");
      }
    } catch (err: any) {
      console.error("[FollowUpPanel] Error fetching follow-up:", err);
      setErrorMsg(err.message || "An unexpected error occurred while loading follow-ups.");
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  React.useEffect(() => {
    fetchFollowUp();
  }, [fetchFollowUp]);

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
        throw new Error(data.error || "Failed to regenerate follow-ups");
      }

      const data = await res.json();
      if (data.status === "success" && data.followUp) {
        setFollowUp({
          emailContent: data.followUp.emailContent,
          slackContent: data.followUp.slackContent,
          internalUpdate: data.followUp.internalUpdate,
        });
      } else {
        throw new Error("Invalid response format from regenerator");
      }
    } catch (err: any) {
      console.error("[FollowUpPanel] Error regenerating follow-up:", err);
      setErrorMsg(err.message || "Regeneration failed. Please try again.");
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleCopy = async (text: string, formatName: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFormat(formatName);
      setTimeout(() => setCopiedFormat(null), 2000);
    } catch (err) {
      console.error("[FollowUpPanel] Copy failed:", err);
    }
  };

  if (loading) {
    return (
      <div className="w-full flex flex-col items-center justify-center min-h-[300px] text-center space-y-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-xs text-muted-foreground animate-pulse">Compiling post-meeting communications...</p>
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
          <span>Retry loading communications</span>
        </button>
      </div>
    );
  }

  const activeContent = !followUp 
    ? "" 
    : formatTab === "email" 
    ? followUp.emailContent 
    : formatTab === "slack" 
    ? followUp.slackContent 
    : followUp.internalUpdate;

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-200 text-left">
      {/* Title block */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border/30 pb-3 gap-4">
        <div className="space-y-1">
          <CardTitle className="text-sm font-bold flex items-center space-x-2 text-foreground/90">
            <Send className="w-4.5 h-4.5 text-primary" />
            <span>Follow-up Communications</span>
          </CardTitle>
          <CardDescription className="text-4xs uppercase tracking-widest font-semibold text-muted-foreground/60">
            Pre-Formatted Executive Summary drafts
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

      {!followUp ? (
        <div className="flex flex-col items-center justify-center py-12 border border-dashed border-border rounded-xl bg-card/20 text-center text-muted-foreground/60">
          <FileCheck className="w-10 h-10 mb-2 text-muted-foreground/35 stroke-1" />
          <span className="text-xs font-semibold">No follow-ups generated</span>
          <p className="text-[10px] mt-1 max-w-[280px] leading-relaxed">
            The follow-up agent generates communication drafts automatically once meeting notes, decisions, and tasks are resolved.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Format selector buttons */}
          <div className="flex border-b border-border/20 space-x-3.5 pb-2.5 text-xs font-bold tracking-wide">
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
              <span>Email Draft</span>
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
              <span>Slack Snippet</span>
            </button>
            <button
              onClick={() => setFormatTab("internal")}
              className={cn(
                "pb-2 border-b-2 flex items-center gap-1.5 transition-colors outline-none",
                formatTab === "internal"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <FileText className="w-4 h-4" />
              <span>Internal Log</span>
            </button>
          </div>

          {/* Code block content viewer */}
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

            <CardContent className="p-5 pt-12 sm:pt-5">
              <pre className="text-xs font-sans text-foreground/90 whitespace-pre-wrap leading-relaxed max-w-none text-left select-text bg-transparent pr-8">
                {activeContent}
              </pre>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
