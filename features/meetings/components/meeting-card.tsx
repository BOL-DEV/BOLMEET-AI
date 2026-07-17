import * as React from "react";
import NextLink from "next/link";
import { Video, Calendar, Users, ArrowUpRight, CheckCircle2, FileText } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MeetingCardProps {
  id: string;
  title: string;
  meetingCode: string;
  status: "UPCOMING" | "ACTIVE" | "COMPLETED";
  createdAt: Date;
  onJoin: (code: string) => void;
  isHost?: boolean;
}

export function MeetingCard({
  id,
  title,
  meetingCode,
  status,
  createdAt,
  onJoin,
  isHost = false,
}: MeetingCardProps) {
  const formattedDate = new Date(createdAt).toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const showStartBtn = status === "UPCOMING" && isHost;

  return (
    <Card className="bg-card border-border p-5 flex items-center justify-between hover:border-border/85 transition-all duration-200 group">
      <div className="flex items-start space-x-3.5 text-left">
        <div className={cn(
          "p-2.5 rounded-xl border transition-colors duration-200",
          status === "ACTIVE" 
            ? "bg-emerald-950/20 border-emerald-900/40 text-emerald-400" 
            : showStartBtn
            ? "bg-emerald-950/10 border-emerald-900/30 text-emerald-400"
            : status === "UPCOMING"
            ? "bg-secondary border-border text-muted-foreground"
            : "bg-card border-border/40 text-muted-foreground/50"
        )}>
          <Video className="w-5 h-5" />
        </div>

        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <span className="font-semibold text-sm text-foreground/90 group-hover:text-foreground transition-colors">
              {title}
            </span>
            {status === "ACTIVE" && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-3xs font-bold bg-primary/10 border border-primary/30 text-primary animate-pulse">
                LIVE
              </span>
            )}
            {status === "COMPLETED" && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-3xs font-semibold bg-secondary border border-border text-muted-foreground">
                ENDED
              </span>
            )}
          </div>

          <div className="flex items-center space-x-3 text-xs text-muted-foreground font-medium">
            <span className="flex items-center">
              <Calendar className="w-3.5 h-3.5 mr-1 text-muted-foreground/60" />
              {formattedDate}
            </span>
            <span>•</span>
            <span className="font-mono bg-secondary px-1.5 py-0.2 rounded border border-border text-muted-foreground">
              Code: {meetingCode}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center space-x-3">
        {status === "COMPLETED" ? (
          <NextLink href={`/meeting/${id}`}>
            <Button
              variant="outline"
              size="sm"
              className="border-border hover:bg-secondary text-foreground/80 flex items-center space-x-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>View Report</span>
            </Button>
          </NextLink>
        ) : (
          <Button
            variant={status === "ACTIVE" || showStartBtn ? "default" : "outline"}
            size="sm"
            onClick={() => onJoin(meetingCode)}
            className={cn(
              status === "ACTIVE" || showStartBtn
                ? "bg-primary hover:bg-primary/95 text-primary-foreground shadow-md shadow-primary/10" 
                : "border-border hover:bg-secondary text-foreground/80"
            )}
          >
            {showStartBtn ? "Start Meeting" : "Join Call"} <ArrowUpRight className="w-3.5 h-3.5 ml-1 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Button>
        )}
      </div>
    </Card>
  );
}
