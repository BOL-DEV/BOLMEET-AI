"use client";

import * as React from "react";
import { 
  CheckCircle2, 
  HelpCircle, 
  Clock, 
  Users, 
  Gavel, 
  Loader2, 
  AlertCircle,
  FileSpreadsheet
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface Decision {
  id: string;
  meetingId: string;
  content: string;
  context: string;
  madeBy: string[]; // List of participant names
  timestamp: string; // MM:SS format
  confidence: number;
  status: "ACTIVE" | "REVERSED" | "SUPERSEDED";
  createdAt: string;
}

interface DecisionPanelProps {
  meetingId: string;
}

export function DecisionPanel({ meetingId }: DecisionPanelProps) {
  const [decisions, setDecisions] = React.useState<Decision[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const fetchDecisions = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/meeting/decisions?meetingId=${meetingId}`);
      if (!res.ok) {
        throw new Error("Failed to fetch decisions");
      }
      const data = await res.json();
      if (data.status === "success") {
        setDecisions(data.decisions);
      } else {
        throw new Error(data.error || "Failed to load decisions");
      }
    } catch (err: any) {
      console.error("[DecisionPanel] Error loading decisions:", err);
      setErrorMsg(err.message || "An unexpected error occurred while loading decisions.");
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  React.useEffect(() => {
    fetchDecisions();
  }, [fetchDecisions]);

  const getConfidenceBadge = (confidence: number) => {
    const score = Math.round(confidence * 100);
    let colorClass = "bg-red-950/20 border-red-900/30 text-red-400";
    if (score >= 85) {
      colorClass = "bg-emerald-950/15 border-emerald-900/30 text-emerald-400";
    } else if (score >= 65) {
      colorClass = "bg-amber-950/20 border-amber-900/30 text-amber-400";
    }
    return (
      <span className={cn("inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border", colorClass)}>
        {score}% Confidence
      </span>
    );
  };

  const getStatusBadge = (status: Decision["status"]) => {
    let styles = "bg-secondary text-muted-foreground border-border/50";
    if (status === "ACTIVE") {
      styles = "bg-emerald-500/10 border-emerald-500/20 text-emerald-400";
    } else if (status === "SUPERSEDED") {
      styles = "bg-amber-500/10 border-amber-500/20 text-amber-400";
    } else if (status === "REVERSED") {
      styles = "bg-red-500/10 border-red-500/20 text-red-400";
    }
    return (
      <span className={cn("inline-flex items-center px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider font-bold border", styles)}>
        {status}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="w-full flex flex-col items-center justify-center min-h-[300px] text-center space-y-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-xs text-muted-foreground animate-pulse">Extracting finalized decisions...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="w-full max-w-md mx-auto py-8 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-destructive/80 mx-auto" />
        <p className="text-xs text-muted-foreground">{errorMsg}</p>
        <button 
          onClick={fetchDecisions} 
          className="text-xs font-semibold text-primary hover:underline flex items-center justify-center space-x-1.5 mx-auto"
        >
          <span>Retry loading decisions</span>
        </button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-200 text-left">
      <div className="flex items-center justify-between border-b border-border/30 pb-3">
        <div className="space-y-1">
          <CardTitle className="text-sm font-bold flex items-center space-x-2 text-foreground/90">
            <Gavel className="w-4.5 h-4.5 text-primary" />
            <span>Concluded Decisions ({decisions.length})</span>
          </CardTitle>
          <CardDescription className="text-4xs uppercase tracking-widest font-semibold text-muted-foreground/60">
            AI Consensus Log & Alignment Registry
          </CardDescription>
        </div>
      </div>

      {decisions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 border border-dashed border-border rounded-xl bg-card/20 text-center text-muted-foreground/60">
          <FileSpreadsheet className="w-10 h-10 mb-2 text-muted-foreground/35 stroke-1" />
          <span className="text-xs font-semibold">No confirmed decisions detected</span>
          <p className="text-[10px] mt-1 max-w-[280px] leading-relaxed">
            The decision agent requires clear consensus agreements in transcripts. Proposals without verbal alignment are excluded.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4.5">
          {decisions.map((decision) => {
            return (
              <Card 
                key={decision.id} 
                className="bg-card/40 border-border/80 shadow hover:border-border hover:shadow-md transition-all duration-200"
              >
                <CardHeader className="p-4 sm:p-5 pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-6 h-6 rounded bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                        <CheckCircle2 className="w-4.5 h-4.5" />
                      </div>
                      <span className="text-xs font-mono font-semibold bg-secondary/80 text-foreground/80 px-2 py-0.5 rounded border border-border/40 flex items-center gap-1 shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                        {decision.timestamp}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {getConfidenceBadge(decision.confidence)}
                      {getStatusBadge(decision.status)}
                    </div>
                  </div>

                  <h3 className="text-sm sm:text-md font-bold text-foreground/90 mt-3 leading-snug">
                    {decision.content}
                  </h3>
                </CardHeader>

                <CardContent className="px-4 sm:px-5 pb-4 sm:pb-5 space-y-4">
                  {/* Reasoning context */}
                  <div className="p-3 bg-secondary/30 rounded-lg border border-border/30 text-xs text-muted-foreground/90 leading-relaxed">
                    <div className="font-bold text-[10px] text-foreground/75 uppercase tracking-wider mb-1">
                      Reasoning & Context
                    </div>
                    {decision.context}
                  </div>

                  {/* Participants involved */}
                  {decision.madeBy.length > 0 && (
                    <div className="flex items-center gap-2.5 pt-1">
                      <span className="text-3xs uppercase tracking-wider font-semibold text-muted-foreground/60 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        Aligned:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {decision.madeBy.map((name, i) => {
                          const initials = name
                            .split(" ")
                            .map((n) => n.charAt(0))
                            .join("")
                            .substring(0, 2)
                            .toUpperCase();
                          return (
                            <span 
                              key={i} 
                              title={name}
                              className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded-full text-3xs font-medium bg-primary/10 border border-primary/25 text-primary"
                            >
                              <span className="w-3 h-3 rounded-full bg-primary/20 flex items-center justify-center text-[8px] font-bold">
                                {initials}
                              </span>
                              <span>{name}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
