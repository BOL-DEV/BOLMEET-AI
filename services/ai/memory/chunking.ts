export interface MemoryChunk {
  content: string;
  sourceType: "TRANSCRIPT" | "SUMMARY" | "DECISION" | "TASK" | "VISUAL_CONTEXT";
  metadata: {
    speaker?: string;
    timestamp?: string;
    meetingTitle?: string;
    sourceReference?: string;
  };
}

/**
 * Splits meeting summary, decisions, tasks, and transcripts into searchable semantic chunks.
 */
export function chunkMeetingData(
  meetingTitle: string,
  data: {
    summary?: string;
    decisions?: any[];
    tasks?: any[];
    transcripts?: any[];
    visualContexts?: any[];
  }
): MemoryChunk[] {
  const chunks: MemoryChunk[] = [];

  // 1. Chunk Summary (by paragraph)
  if (data.summary) {
    const paragraphs = data.summary
      .split("\n")
      .map((p) => p.trim())
      .filter((p) => p.length > 20); // Keep meaningful paragraphs

    paragraphs.forEach((p, index) => {
      chunks.push({
        content: `Summary block: ${p}`,
        sourceType: "SUMMARY",
        metadata: {
          meetingTitle,
          sourceReference: `summary-paragraph-${index + 1}`,
        },
      });
    });
  }

  // 2. Chunk Decisions (one chunk per decision)
  if (data.decisions) {
    data.decisions.forEach((d) => {
      chunks.push({
        content: `Decision: ${d.content}\nReasoning/Context: ${d.context}\nMade by: ${d.madeBy?.join(", ") || "All"}`,
        sourceType: "DECISION",
        metadata: {
          timestamp: d.timestamp || "00:00",
          meetingTitle,
          sourceReference: `decision-${d.id}`,
        },
      });
    });
  }

  // 3. Chunk Tasks (one chunk per task)
  if (data.tasks) {
    data.tasks.forEach((t) => {
      chunks.push({
        content: `Action Item / Task: ${t.title}\nDescription: ${t.description || "N/A"}\nAssigned to: ${t.assignedTo || "Unassigned"}\nDeadline: ${t.deadline || "None"}`,
        sourceType: "TASK",
        metadata: {
          meetingTitle,
          sourceReference: `task-${t.id}`,
        },
      });
    });
  }

  // 4. Chunk Visual Contexts (one chunk per visual description)
  if (data.visualContexts) {
    data.visualContexts.forEach((vc) => {
      chunks.push({
        content: `Visual screen content description: ${vc.description}\nPrimary screen topics: ${vc.topics?.join(", ") || "N/A"}`,
        sourceType: "VISUAL_CONTEXT",
        metadata: {
          meetingTitle,
          sourceReference: `visual-context-${vc.id}`,
        },
      });
    });
  }

  // 5. Chunk Transcripts (group every 10 transcript entries for dialogue context)
  if (data.transcripts && data.transcripts.length > 0) {
    const linesPerChunk = 10;
    for (let i = 0; i < data.transcripts.length; i += linesPerChunk) {
      const slice = data.transcripts.slice(i, i + linesPerChunk);
      
      const combinedText = slice
        .map((t) => `[${formatTime(t.startTime)}] ${t.speakerName}: ${t.content}`)
        .join("\n");

      // Use the first timestamp and speakers in metadata
      const firstTimestamp = formatTime(slice[0].startTime);
      const speakers = Array.from(new Set(slice.map((s) => s.speakerName))).join(", ");

      chunks.push({
        content: combinedText,
        sourceType: "TRANSCRIPT",
        metadata: {
          speaker: speakers,
          timestamp: firstTimestamp,
          meetingTitle,
          sourceReference: `transcript-block-${i / linesPerChunk + 1}`,
        },
      });
    }
  }

  return chunks;
}

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}
