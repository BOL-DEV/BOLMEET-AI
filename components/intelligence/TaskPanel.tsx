"use client";

import * as React from "react";
import { 
  ClipboardList, 
  User, 
  Calendar, 
  CheckSquare, 
  AlertCircle,
  Loader2,
  History,
  TrendingUp
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface TaskActivity {
  id: string;
  action: string;
  createdAt: string;
}

interface Task {
  id: string;
  meetingId: string;
  title: string;
  description: string | null;
  assignedTo: string | null;
  deadline: string | null;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  confidence: number;
  createdAt: string;
  activities?: TaskActivity[];
}

interface TaskPanelProps {
  meetingId: string;
}

export function TaskPanel({ meetingId }: TaskPanelProps) {
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  
  // Track expanded history blocks for each task ID
  const [expandedTasks, setExpandedTasks] = React.useState<Record<string, boolean>>({});

  const fetchTasks = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/meeting/tasks?meetingId=${meetingId}`);
      if (!res.ok) {
        throw new Error("Failed to fetch action items");
      }
      const data = await res.json();
      if (data.status === "success") {
        setTasks(data.tasks);
      } else {
        throw new Error(data.error || "Failed to load tasks");
      }
    } catch (err: any) {
      console.error("[TaskPanel] Error loading tasks:", err);
      setErrorMsg(err.message || "An unexpected error occurred while loading tasks.");
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  React.useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    try {
      const res = await fetch("/api/meeting/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, status: newStatus }),
      });

      if (!res.ok) {
        throw new Error("Failed to update status");
      }

      const data = await res.json();
      if (data.status === "success" && data.task) {
        // Update local state cleanly
        setTasks(prevTasks => prevTasks.map(t => t.id === taskId ? {
          ...t,
          status: data.task.status,
          activities: data.task.activities
        } : t));
      }
    } catch (err) {
      console.error("[TaskPanel] Status update failed:", err);
      alert("Failed to update task status");
    }
  };

  const toggleExpand = (taskId: string) => {
    setExpandedTasks(prev => ({
      ...prev,
      [taskId]: !prev[taskId]
    }));
  };

  const getConfidenceBadge = (confidence: number) => {
    const score = Math.round(confidence * 100);
    let colorClass = "bg-red-950/20 border-red-900/30 text-red-400";
    if (score >= 85) {
      colorClass = "bg-primary/10 border-primary/25 text-primary";
    } else if (score >= 65) {
      colorClass = "bg-amber-950/20 border-amber-900/30 text-amber-400";
    }
    return (
      <span className={cn("inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border", colorClass)}>
        {score}% Confidence
      </span>
    );
  };

  const getActivityLabel = (action: string) => {
    switch (action) {
      case "TASK_CREATED":
        return "✨ Created via Meeting Transcript";
      case "TASK_ASSIGNED":
        return "👤 Assignee Status Modified / Started";
      case "TASK_COMPLETED":
        return "✅ Marked Concluded / Done";
      case "TASK_SENT_TO_SLACK":
        return "💬 Dispatched Workspace Notification to Slack";
      default:
        return `🛠️ ${action}`;
    }
  };

  if (loading) {
    return (
      <div className="w-full flex flex-col items-center justify-center min-h-[300px] text-center space-y-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-xs text-muted-foreground animate-pulse">Extracting actionable task registry...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="w-full max-w-md mx-auto py-8 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-destructive/80 mx-auto" />
        <p className="text-xs text-muted-foreground">{errorMsg}</p>
        <button 
          onClick={fetchTasks} 
          className="text-xs font-semibold text-primary hover:underline flex items-center justify-center space-x-1.5 mx-auto"
        >
          <span>Retry loading tasks</span>
        </button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-200 text-left">
      <div className="flex items-center justify-between border-b border-border/30 pb-3">
        <div className="space-y-1">
          <CardTitle className="text-sm font-bold flex items-center space-x-2 text-foreground/90">
            <ClipboardList className="w-4.5 h-4.5 text-primary" />
            <span>Action Workspace ({tasks.length})</span>
          </CardTitle>
          <CardDescription className="text-4xs uppercase tracking-widest font-semibold text-muted-foreground/60">
            Automated Task Commitments & Lifecycle Tracker
          </CardDescription>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 border border-dashed border-border rounded-xl bg-card/20 text-center text-muted-foreground/60">
          <CheckSquare className="w-10 h-10 mb-2 text-muted-foreground/35 stroke-1" />
          <span className="text-xs font-semibold">No actionable tasks identified</span>
          <p className="text-[10px] mt-1 max-w-[280px] leading-relaxed">
            The task agent parses active statements such as "Sarah will do X" or "I commit to Y". No clear assignments were found.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4.5">
          {tasks.map((task) => {
            const initials = task.assignedTo
              ? task.assignedTo
                  .split(" ")
                  .map((n) => n.charAt(0))
                  .join("")
                  .substring(0, 2)
                  .toUpperCase()
              : null;

            return (
              <Card 
                key={task.id} 
                className={cn(
                  "bg-card/40 border-border/80 shadow hover:shadow-md transition-all duration-200",
                  task.status === "DONE" && "opacity-75 hover:opacity-100"
                )}
              >
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      {/* Upper row: Status & Confidence */}
                      <div className="flex flex-wrap items-center gap-2.5">
                        {/* Interactive Status Selector */}
                        <div className="flex items-center space-x-1.5 bg-secondary/80 border border-border/50 px-2 py-0.5 rounded">
                          <TrendingUp className="w-3.5 h-3.5 text-muted-foreground/60" />
                          <select
                            value={task.status}
                            onChange={(e) => handleStatusChange(task.id, e.target.value)}
                            className="bg-transparent text-[10px] font-bold text-foreground/80 outline-none border-none cursor-pointer pr-1 uppercase tracking-wider"
                          >
                            <option value="TODO" className="bg-card text-foreground">TODO</option>
                            <option value="IN_PROGRESS" className="bg-card text-foreground">IN PROGRESS</option>
                            <option value="DONE" className="bg-card text-foreground">DONE</option>
                          </select>
                        </div>

                        {getConfidenceBadge(task.confidence)}
                      </div>

                      {/* Task Title */}
                      <h3 className={cn(
                        "text-sm sm:text-md font-bold text-foreground/90 leading-snug",
                        task.status === "DONE" && "line-through text-muted-foreground"
                      )}>
                        {task.title}
                      </h3>

                      {/* Description */}
                      {task.description && (
                        <p className="text-xs text-muted-foreground/90 leading-relaxed max-w-2xl">
                          {task.description}
                        </p>
                      )}

                      {/* Lower Row: Deadlines */}
                      {task.deadline && (
                        <div className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-3xs font-mono font-semibold bg-secondary/80 text-foreground/80 border border-border/40">
                          <Calendar className="w-3.5 h-3.5 text-muted-foreground/75" />
                          <span>Due: {task.deadline}</span>
                        </div>
                      )}
                    </div>

                    {/* Assignee Badge */}
                    <div className="shrink-0 flex items-center md:justify-end">
                      {task.assignedTo ? (
                        <div className="flex items-center space-x-2.5 bg-primary/10 border border-primary/20 px-3 py-1.5 rounded-lg">
                          <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-3xs border border-primary/30 shadow-inner">
                            {initials}
                          </div>
                          <div className="text-left">
                            <div className="text-[10px] text-muted-foreground/60 uppercase tracking-widest font-semibold leading-none mb-0.5">
                              Assignee
                            </div>
                            <div className="text-xs font-semibold text-primary leading-tight">
                              {task.assignedTo}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2.5 bg-secondary/60 border border-border/50 px-3 py-1.5 rounded-lg text-muted-foreground/70">
                          <div className="w-7 h-7 rounded-full bg-secondary border border-border/60 flex items-center justify-center text-muted-foreground/50">
                            <User className="w-4.5 h-4.5" />
                          </div>
                          <div className="text-left">
                            <div className="text-[10px] text-muted-foreground/45 uppercase tracking-widest font-semibold leading-none mb-0.5">
                              Assignee
                            </div>
                            <div className="text-xs font-semibold leading-tight text-muted-foreground/75">
                              Unassigned
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Task Activities Collapsible History */}
                  <div className="pt-2 border-t border-border/20">
                    <button
                      onClick={() => toggleExpand(task.id)}
                      className="text-4xs uppercase tracking-wider text-muted-foreground/60 font-bold hover:text-foreground hover:underline flex items-center space-x-1.5"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>{expandedTasks[task.id] ? "Hide History Log" : "View History Log"} ({task.activities?.length || 0})</span>
                    </button>

                    {expandedTasks[task.id] && (
                      <div className="mt-2.5 p-3 rounded-lg bg-secondary/25 border border-border/30 space-y-2 max-h-[140px] overflow-y-auto animate-in slide-in-from-top-1 duration-150">
                        {!task.activities || task.activities.length === 0 ? (
                          <p className="text-[10px] text-muted-foreground/60 italic text-left">No logs registered yet.</p>
                        ) : (
                          <div className="space-y-2 text-left font-mono text-[9px] leading-relaxed">
                            {task.activities.map((act) => (
                              <div key={act.id} className="flex justify-between items-center text-muted-foreground border-b border-border/10 pb-1.5 last:border-none last:pb-0">
                                <span className="font-semibold text-foreground/80">{getActivityLabel(act.action)}</span>
                                <span className="text-[8px] text-muted-foreground/50">
                                  {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
