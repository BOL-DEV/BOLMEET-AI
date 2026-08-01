"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { 
  Sparkles, 
  Loader2, 
  AlertTriangle, 
  RefreshCw, 
  BookOpen, 
  ListTodo, 
  Eye, 
  ArrowLeft,
  Calendar,
  Users,
  FileDown
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DecisionPanel } from "@/components/intelligence/DecisionPanel";
import { TaskPanel } from "@/components/intelligence/TaskPanel";
import { CollaborationPanel } from "@/components/intelligence/CollaborationPanel";

interface MeetingReportProps {
  meetingId: string;
  meetingTitle?: string;
  isSignedIn?: boolean;
}

interface ReportData {
  id: string;
  meetingId: string;
  summary: string;
  topics: string[];
  keyPoints: string[];
  visualInsights: string[];
  createdAt: string;
}

export function MeetingReport({ meetingId, meetingTitle = "Meeting Room", isSignedIn = false }: MeetingReportProps) {
  const router = useRouter();
  const [report, setReport] = React.useState<ReportData | null>(null);
  const [status, setStatus] = React.useState<"loading" | "generating" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isRegenerating, setIsRegenerating] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<"summary" | "decisions" | "tasks" | "collaboration">("summary");
  const [decisionKey, setDecisionKey] = React.useState(0);
  const [exportingFormat, setExportingFormat] = React.useState<"markdown" | "pdf" | "docx" | null>(null);

  const handleDownloadExport = async (format: "markdown" | "pdf" | "docx") => {
    setExportingFormat(format);
    try {
      const res = await fetch("/api/meeting/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meetingId, format }),
      });

      if (!res.ok) {
        throw new Error("Failed to generate export file");
      }

      const data = await res.json();
      if (data.signedUrl) {
        window.open(data.signedUrl, "_blank");
      } else {
        throw new Error("Signed URL not returned from export engine");
      }
    } catch (err: any) {
      console.error("[DownloadExport] Error:", err);
      alert(err.message || "Failed to download summary file.");
    } finally {
      setExportingFormat(null);
    }
  };

  const fetchReport = React.useCallback(async (isSilent = false) => {
    if (!isSilent) {
      setStatus("loading");
    }
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/meeting/report?meetingId=${meetingId}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to fetch meeting report");
      }

      const data = await res.json();

      if (data.status === "generating") {
        setStatus("generating");
        // Poll again in 3 seconds
        setTimeout(() => fetchReport(true), 3000);
      } else if (data.status === "success") {
        setReport(data.report);
        setStatus("success");
      }
    } catch (err: any) {
      console.error("[MeetingReport] Error fetching report:", err);
      setStatus("error");
      setErrorMsg(err.message || "An unexpected error occurred while loading the report.");
    }
  }, [meetingId]);

  React.useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleGenerateManual = async () => {
    setIsRegenerating(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/meeting/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meetingId }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to generate report");
      }

      const data = await res.json();
      if (data.status === "success" && data.report) {
        setReport(data.report);
        setStatus("success");
        setDecisionKey((prev) => prev + 1);
      } else {
        throw new Error("Invalid response format from report generator");
      }
    } catch (err: any) {
      console.error("[MeetingReport] Error manually generating report:", err);
      setErrorMsg(err.message || "Manual generation failed. Please try again.");
    } finally {
      setIsRegenerating(false);
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (_) {
      return "Just now";
    }
  };

  // 1. LOADING STATE
  if (status === "loading") {
    return (
      <div className="w-full max-w-4xl p-6 flex flex-col items-center justify-center min-h-[400px] text-center space-y-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-sm text-muted-foreground animate-pulse">Loading meeting report history...</p>
      </div>
    );
  }

  // 2. GENERATING STATE (Asynchronous processing indicator)
  if (status === "generating") {
    return (
      <div className="w-full max-w-xl mx-auto p-8 text-center space-y-6">
        <Card className="border border-border/80 bg-card/50 shadow-2xl p-8 flex flex-col items-center space-y-6">
          <div className="relative flex items-center justify-center">
            <div className="w-16 h-16 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
            <Sparkles className="w-6 h-6 text-primary absolute animate-pulse" />
          </div>
          
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">Analyzing Meeting Data</h2>
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold">BOLMEET AI Report Agent Active</p>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground max-w-sm">
            We are processing the chronological transcripts, compiling screen-share contexts, and structuring your summary. This normally takes 10-15 seconds.
          </p>

          <div className="w-full bg-secondary/40 rounded-full h-1.5 overflow-hidden">
            <div className="bg-primary h-1.5 rounded-full animate-infinite-loading w-1/3" />
          </div>
        </Card>
      </div>
    );
  }

  // 3. ERROR STATE
  if (status === "error" || !report) {
    return (
      <div className="w-full max-w-md mx-auto p-6 text-center space-y-6">
        <Card className="border-red-500/20 bg-red-500/5 shadow-2xl p-6 flex flex-col items-center space-y-4">
          <AlertTriangle className="w-12 h-12 text-red-500/80" />
          <h2 className="text-md font-bold text-foreground">Report Generation Failed</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {errorMsg || "We encountered an issue preparing the summary report from this session's transcripts."}
          </p>

          <div className="flex flex-col sm:flex-row gap-2 w-full mt-2">
            <Button
              onClick={handleGenerateManual}
              disabled={isRegenerating}
              className="flex-1 bg-primary hover:bg-primary/95 text-primary-foreground font-semibold flex items-center justify-center space-x-1.5"
            >
              {isRegenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>{isRegenerating ? "Generating..." : "Retry Generation"}</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push(isSignedIn ? "/dashboard" : "/")}
              className="flex-1 border-border text-foreground hover:bg-secondary"
            >
              Exit to Workspace
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // 4. SUCCESS STATE (Render Summary Report)
  return (
    <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-6 animate-in fade-in duration-200">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-5">
        <div className="text-left space-y-1.5">
          <div className="flex items-center space-x-2">
            <div className="h-6 w-6 rounded bg-gradient-to-br from-primary to-emerald-700 flex items-center justify-center text-white font-bold text-xs">
              B
            </div>
            <span className="text-3xs font-semibold text-muted-foreground/60 uppercase tracking-widest">Meeting Summary Report</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">{meetingTitle}</h1>
          <div className="flex flex-wrap items-center gap-3 text-3xs text-muted-foreground font-medium">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {formatDate(report.createdAt)}
            </span>
            <span className="h-3 w-px bg-border" />
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-4xs font-medium bg-emerald-950/15 border border-emerald-900/30 text-emerald-400">
              Generated by AI Agent
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <Button
            variant="outline"
            onClick={() => handleDownloadExport("markdown")}
            disabled={exportingFormat !== null}
            className="border-border text-foreground/80 hover:bg-secondary flex items-center space-x-1.5 text-2xs"
          >
            {exportingFormat === "markdown" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5 text-zinc-500" />}
            <span>Export MD</span>
          </Button>

          <Button
            variant="outline"
            onClick={() => handleDownloadExport("pdf")}
            disabled={exportingFormat !== null}
            className="border-border text-foreground/80 hover:bg-secondary flex items-center space-x-1.5 text-2xs"
          >
            {exportingFormat === "pdf" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5 text-red-400" />}
            <span>Export PDF</span>
          </Button>

          <Button
            variant="outline"
            onClick={() => handleDownloadExport("docx")}
            disabled={exportingFormat !== null}
            className="border-border text-foreground/80 hover:bg-secondary flex items-center space-x-1.5 text-2xs"
          >
            {exportingFormat === "docx" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5 text-blue-400" />}
            <span>Export DOCX</span>
          </Button>

          <Button
            variant="outline"
            onClick={() => router.push(isSignedIn ? "/dashboard" : "/")}
            className="border-border text-foreground/80 hover:bg-secondary flex items-center space-x-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Exit to Workspace</span>
          </Button>
        </div>
      </div>

      {/* Tab Controls */}
      <div className="flex border-b border-border/40 space-x-6 text-xs sm:text-sm font-semibold tracking-wide shrink-0">
        <button
          onClick={() => setActiveTab("summary")}
          className={cn(
            "pb-3 border-b-2 transition-colors duration-150 outline-none",
            activeTab === "summary"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          Summary Report
        </button>
        <button
          onClick={() => setActiveTab("decisions")}
          className={cn(
            "pb-3 border-b-2 transition-colors duration-150 outline-none",
            activeTab === "decisions"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          Decision Registry
        </button>
        <button
          onClick={() => setActiveTab("tasks")}
          className={cn(
            "pb-3 border-b-2 transition-colors duration-150 outline-none",
            activeTab === "tasks"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          Action Items
        </button>
        <button
          onClick={() => setActiveTab("collaboration")}
          className={cn(
            "pb-3 border-b-2 transition-colors duration-150 outline-none",
            activeTab === "collaboration"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          Collaboration
        </button>
      </div>

      {activeTab === "summary" ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in duration-150">
          {/* Left/Middle: Executive Summary & keyPoints */}
          <div className="md:col-span-2 space-y-6">
            {/* Executive Summary */}
            <Card className="bg-card/45 border-border/80 shadow-md">
              <CardHeader className="pb-3 border-b border-border/20">
                <CardTitle className="text-sm font-bold flex items-center space-x-2 text-foreground/90">
                  <BookOpen className="w-4 h-4 text-primary" />
                  <span>Executive Summary</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 text-left">
                <p className="text-xs sm:text-sm leading-relaxed text-foreground/95 whitespace-pre-line">
                  {report.summary}
                </p>
              </CardContent>
            </Card>

            {/* Key Discussion Points */}
            <Card className="bg-card/45 border-border/80 shadow-md">
              <CardHeader className="pb-3 border-b border-border/20">
                <CardTitle className="text-sm font-bold flex items-center space-x-2 text-foreground/90">
                  <ListTodo className="w-4 h-4 text-primary" />
                  <span>Key Discussion Points</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 text-left">
                {report.keyPoints.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No key points extracted.</p>
                ) : (
                  <ul className="space-y-3">
                    {report.keyPoints.map((point, index) => (
                      <li key={index} className="flex items-start space-x-2.5 text-xs sm:text-sm leading-relaxed text-foreground/90">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right: Topics & Visual Insights */}
          <div className="space-y-6">
            {/* Topics Tag Card */}
            <Card className="bg-card/45 border-border/80 shadow-md">
              <CardHeader className="pb-3 border-b border-border/20">
                <CardTitle className="text-sm font-bold flex items-center space-x-2 text-foreground/90">
                  <Users className="w-4 h-4 text-primary" />
                  <span>Primary Topics</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 text-left">
                {report.topics.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No primary topics identified.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {report.topics.map((topic, index) => (
                      <span 
                        key={index} 
                        className="px-2.5 py-1 rounded text-3xs font-semibold bg-secondary/80 border border-border/50 text-foreground/80 hover:text-foreground transition-all duration-150"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Visual Insights */}
            <Card className="bg-card/45 border-border/80 shadow-md">
              <CardHeader className="pb-3 border-b border-border/20">
                <CardTitle className="text-sm font-bold flex items-center space-x-2 text-foreground/90">
                  <Eye className="w-4 h-4 text-primary" />
                  <span>Visual Insights</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 text-left">
                {report.visualInsights.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground/60 text-xs">
                    <p>No screen capture visual insights recorded from this meeting session.</p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {report.visualInsights.map((insight, index) => (
                      <li key={index} className="flex items-start space-x-2.5 text-xs leading-relaxed text-foreground/85">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                        <span>{insight}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* Manual Regenerate Action */}
            <Card className="bg-primary/5 border border-primary/10 shadow-sm p-4 text-center">
              <p className="text-4xs text-muted-foreground/80 leading-normal mb-3">
                Need to refresh the analysis? You can trigger the AI agent to rebuild the report.
              </p>
              <Button
                variant="outline"
                onClick={handleGenerateManual}
                disabled={isRegenerating}
                className="w-full text-xs font-semibold border-primary/20 text-primary hover:bg-primary/10 hover:text-primary flex items-center justify-center space-x-1.5"
              >
                {isRegenerating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>{isRegenerating ? "Regenerating..." : "Regenerate Report"}</span>
              </Button>
            </Card>
          </div>
        </div>
      ) : activeTab === "decisions" ? (
        <div className="animate-in fade-in duration-150">
          <DecisionPanel key={decisionKey} meetingId={meetingId} />
        </div>
      ) : activeTab === "tasks" ? (
        <div className="animate-in fade-in duration-150">
          <TaskPanel key={decisionKey} meetingId={meetingId} />
        </div>
      ) : (
        <div className="animate-in fade-in duration-150">
          <CollaborationPanel key={decisionKey} meetingId={meetingId} />
        </div>
      )}
    </div>
  );
}
