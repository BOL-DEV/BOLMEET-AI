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

        <div className="space-y-1">
          {parseCustomMarkdown(message.content)}
        </div>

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

function parseCustomMarkdown(content: string): React.ReactNode {
  const lines = content.split("\n");
  
  return lines.map((line, lineIdx) => {
    if (line.trim() === "---") {
      return <hr key={lineIdx} className="my-3.5 border-border/10" />;
    }

    if (line.startsWith("### ")) {
      return (
        <h4 key={lineIdx} className="text-zinc-200 text-sm font-semibold mt-4 mb-2">
          {parseInlineMarkdown(line.substring(4))}
        </h4>
      );
    }
    if (line.startsWith("## ")) {
      return (
        <h3 key={lineIdx} className="text-zinc-100 text-base font-bold mt-5 mb-2.5">
          {parseInlineMarkdown(line.substring(3))}
        </h3>
      );
    }
    if (line.startsWith("# ")) {
      return (
        <h2 key={lineIdx} className="text-zinc-50 text-lg font-extrabold mt-6 mb-3">
          {parseInlineMarkdown(line.substring(2))}
        </h2>
      );
    }

    if (line.trim().startsWith("* ") || line.trim().startsWith("- ")) {
      const isNested = line.startsWith("  ") || line.startsWith("\t");
      const textOnly = line.trim().substring(2);
      return (
        <div key={lineIdx} className={cn("flex items-start gap-1.5 text-zinc-300", isNested ? "pl-5 py-0.5 text-3xs" : "pl-1.5 py-1")}>
          <span className="text-primary shrink-0 mt-1.5">•</span>
          <span>{parseInlineMarkdown(textOnly)}</span>
        </div>
      );
    }

    if (line.trim() === "") {
      return <div key={lineIdx} className="h-2" />;
    }

    return (
      <p key={lineIdx} className="text-zinc-300 leading-relaxed py-0.5">
        {parseInlineMarkdown(line)}
      </p>
    );
  });
}

function parseInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let currentText = text;
  let index = 0;
  
  while (currentText.length > 0) {
    const boldIdx = currentText.indexOf("**");
    const codeIdx = currentText.indexOf("`");
    
    if (boldIdx !== -1 && (codeIdx === -1 || boldIdx < codeIdx)) {
      if (boldIdx > 0) {
        parts.push(currentText.substring(0, boldIdx));
      }
      
      const nextBold = currentText.indexOf("**", boldIdx + 2);
      if (nextBold !== -1) {
        const boldText = currentText.substring(boldIdx + 2, nextBold);
        parts.push(
          <strong key={index++} className="font-bold text-zinc-100">
            {boldText}
          </strong>
        );
        currentText = currentText.substring(nextBold + 2);
      } else {
        parts.push(currentText.substring(boldIdx));
        break;
      }
    } else if (codeIdx !== -1) {
      if (codeIdx > 0) {
        parts.push(currentText.substring(0, codeIdx));
      }
      const nextCode = currentText.indexOf("`", codeIdx + 1);
      if (nextCode !== -1) {
        const codeText = currentText.substring(codeIdx + 1, nextCode);
        parts.push(
          <code key={index++} className="px-1 py-0.5 rounded bg-zinc-900 border border-zinc-800 font-mono text-2xs text-emerald-400 select-all">
            {codeText}
          </code>
        );
        currentText = currentText.substring(nextCode + 1);
      } else {
        parts.push(currentText.substring(codeIdx));
        break;
      }
    } else {
      parts.push(currentText);
      break;
    }
  }
  
  return parts;
}
