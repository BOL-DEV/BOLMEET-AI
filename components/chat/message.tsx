"use client";

import * as React from "react";
import { Brain, User, Library, Sparkles } from "lucide-react";
import { SourceCard } from "./source-card";
import { cn } from "@/lib/utils";

interface Source {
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

interface MessageProps {
  message: {
    id: string;
    role: "user" | "assistant" | string;
    content: string;
    sources?: Source[] | any;
    createdAt?: string;
  };
  sourcesToRender?: Source[] | null; // Pass sources to the assistant reply if available
}

export function Message({ message, sourcesToRender = null }: MessageProps) {
  const isUser = message.role === "user";
  const initials = "ME";

  return (
    <div className={cn("flex w-full gap-3 py-4 border-b border-border/10", isUser ? "justify-end" : "justify-start")}>
      
      {/* Assistant Avatar */}
      {!isUser && (
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-emerald-700 flex items-center justify-center shrink-0 border border-primary/20 shadow-inner">
          <Brain className="w-4.5 h-4.5 text-white" />
        </div>
      )}

      {/* Message Content Bubble */}
      <div className={cn(
        "max-w-3xl space-y-3.5 text-left text-xs sm:text-sm leading-relaxed select-text",
        isUser ? "bg-primary/10 border border-primary/20 px-4 py-3 rounded-2xl rounded-tr-none text-foreground/90" : "text-foreground/90 px-1"
      )}>
        {/* Role labels */}
        {!isUser && (
          <div className="flex items-center space-x-1.5 text-4xs uppercase tracking-widest font-bold text-primary mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>BOLMEET Brain Agent</span>
          </div>
        )}

        <pre className="font-sans whitespace-pre-wrap max-w-none text-left bg-transparent border-none p-0 m-0">
          {message.content}
        </pre>

        {/* Citations / Source Cards */}
        {sourcesToRender && sourcesToRender.length > 0 && (
          <div className="pt-3 space-y-2 border-t border-border/15 animate-in fade-in duration-200">
            <div className="flex items-center space-x-1.5 text-4xs uppercase tracking-widest font-bold text-muted-foreground/60 mb-2">
              <Library className="w-3.5 h-3.5 text-muted-foreground/50" />
              <span>Citations Utilized ({sourcesToRender.length})</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {sourcesToRender.map((src, index) => (
                <SourceCard key={index} source={src} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* User Avatar */}
      {isUser && (
        <div className="w-8 h-8 rounded-full bg-secondary border border-border/80 flex items-center justify-center shrink-0 shadow-inner">
          <User className="w-4.5 h-4.5 text-muted-foreground/60" />
        </div>
      )}
    </div>
  );
}
