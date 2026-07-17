"use client";

import * as React from "react";
import { 
  Search, 
  Brain, 
  Loader2, 
  Calendar, 
  User, 
  Sparkles,
  HelpCircle,
  FileText,
  AlertCircle
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MemoryResult {
  content: string;
  similarity: number;
  sourceType: string;
  metadata: {
    speaker?: string;
    timestamp?: string;
    meetingTitle?: string;
    sourceReference?: string;
  };
}

export default function MemoryTestPage() {
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [results, setResults] = React.useState<MemoryResult[]>([]);
  const [searched, setSearched] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setErrorMsg(null);
    setSearched(true);

    try {
      const res = await fetch(`/api/meeting/memory-test?query=${encodeURIComponent(query)}`);
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Search failed");
      }
      const data = await res.json();
      if (data.status === "success") {
        setResults(data.results);
      }
    } catch (err: any) {
      console.error("[Memory Test UI] Query failed:", err);
      setErrorMsg(err.message || "Failed to retrieve semantic search results.");
    } finally {
      setLoading(false);
    }
  };

  const getSourceBadgeColor = (type: string) => {
    switch (type) {
      case "SUMMARY":
        return "bg-sky-500/10 text-sky-400 border-sky-500/20";
      case "DECISION":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "TASK":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "TRANSCRIPT":
        return "bg-primary/10 text-primary border-primary/20";
      case "VISUAL_CONTEXT":
        return "bg-purple-500/10 text-purple-400 border-purple-500/20";
      default:
        return "bg-secondary text-muted-foreground border-border/50";
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 px-4 py-8 text-left animate-in fade-in duration-300">
      {/* Header Description */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-black text-foreground flex items-center gap-2.5">
            <Brain className="w-7 h-7 text-primary" />
            <span>BOLMEET AI Brain Simulator</span>
          </h1>
          <p className="text-xs text-muted-foreground/80 max-w-2xl leading-relaxed">
            Test and audit BOLMEET's long-term organization memory. Enter a semantic concept or question below, and the AI Brain will fetch matching transcript logs, summaries, tasks, or decisions based on vector cosine similarity.
          </p>
        </div>
      </div>

      {/* Query Search Panel */}
      <div className="grid grid-cols-1 gap-6">
        <Card className="border border-border/60 bg-card/25 shadow-sm">
          <CardContent className="p-5 sm:p-6">
            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 w-4.5 h-4.5 text-muted-foreground/50" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ask anything (e.g. 'What did Ahmed say about PostgreSQL?' or 'Why was the timeline adjusted?')..."
                  className="w-full text-sm bg-secondary/50 border border-border/80 pl-11 pr-4 py-2.5 rounded-lg outline-none focus:border-primary focus:bg-secondary/25 transition-all text-foreground font-semibold placeholder:text-muted-foreground/50"
                  disabled={loading}
                />
              </div>

              <Button
                type="submit"
                disabled={loading || !query.trim()}
                className="h-10 bg-primary hover:bg-primary/95 text-primary-foreground font-bold shadow flex items-center justify-center space-x-1.5 px-6 shrink-0"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>Search Memory</span>
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Results Panel */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              {searched ? `Matching Brain Memories (${results.length})` : "Simulate Semantic Queries"}
            </h2>
          </div>

          {errorMsg && (
            <div className="p-4 rounded-xl border border-destructive/25 bg-destructive/5 text-destructive text-xs flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold">Brain Search Error</div>
                <p className="text-muted-foreground/90">{errorMsg}</p>
              </div>
            </div>
          )}

          {loading ? (
            <div className="w-full flex flex-col items-center justify-center min-h-[250px] text-center space-y-4">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
              <p className="text-xs text-muted-foreground animate-pulse font-medium">Scanning 768-dimensional organization vector memories...</p>
            </div>
          ) : searched && results.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl bg-card/25 text-center text-muted-foreground/60">
              <HelpCircle className="w-10 h-10 mb-2 text-muted-foreground/35 stroke-1" />
              <span className="text-xs font-semibold">No semantically related memories found</span>
              <p className="text-[10px] mt-1 max-w-[280px] leading-relaxed">
                Try entering a query related to meetings where reports have already been completed and processed.
              </p>
            </div>
          ) : !searched ? (
            <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl bg-card/10 text-center text-muted-foreground/60">
              <Brain className="w-10 h-10 mb-2 text-primary/35 stroke-1" />
              <span className="text-xs font-semibold">Brain query sandbox ready</span>
              <p className="text-[10px] mt-1 max-w-[280px] leading-relaxed">
                Perform a search to fetch vector projections matched against transcript passages, decisions, and report tasks.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {results.map((res, index) => {
                const score = Math.round(res.similarity * 100);
                
                return (
                  <Card key={index} className="bg-card/40 border-border/80 shadow-sm hover:border-border transition-all duration-200">
                    <div className="p-4 sm:p-5 space-y-3">
                      {/* Top Row: Meta Tags */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/20 pb-2">
                        <div className="flex items-center gap-2">
                          <span className={cn("px-1.5 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider", getSourceBadgeColor(res.sourceType))}>
                            {res.sourceType}
                          </span>
                          
                          <span className="text-[10px] text-muted-foreground font-semibold flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-muted-foreground/75" />
                            {res.metadata.meetingTitle || "Unknown Meeting"}
                          </span>
                        </div>

                        {/* Match Similarity Score */}
                        <div className="flex items-center gap-1 bg-primary/10 border border-primary/20 px-2 py-0.5 rounded">
                          <Sparkles className="w-3 h-3 text-primary animate-pulse" />
                          <span className="text-[9px] font-bold text-primary">{score}% Similarity</span>
                        </div>
                      </div>

                      {/* Content Passage */}
                      <div className="text-xs sm:text-sm text-foreground/90 font-sans leading-relaxed whitespace-pre-wrap select-text pr-2">
                        {res.content}
                      </div>

                      {/* Timeline/Speaker Info Footer */}
                      {(res.metadata.timestamp || res.metadata.speaker) && (
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[10px] text-muted-foreground/75">
                          {res.metadata.timestamp && (
                            <div className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded font-mono font-semibold bg-secondary/80 text-foreground/80 border border-border/40">
                              <span>Timestamp: {res.metadata.timestamp}</span>
                            </div>
                          )}
                          
                          {res.metadata.speaker && (
                            <span className="flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-muted-foreground/60" />
                              Speaker: <span className="font-semibold">{res.metadata.speaker}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
