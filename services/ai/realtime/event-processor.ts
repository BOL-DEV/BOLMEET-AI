import { prisma } from "@/lib/prisma";
import { detectRealTimeDecisions } from "./decision-stream";
import { detectRealTimeTasks } from "./task-stream";

/**
 * Context Sliding AI Event Processor.
 * Slides a 15-segment transcript window to extract concrete decisions, tasks, questions, and points.
 * Ensures duplicate prevention by comparing text values on database records.
 */
export async function runRealTimeAIProcessor(meetingId: string) {
  try {
    // 1. Fetch last 15 transcripts segments (sliding window context)
    const transcripts = await prisma.transcript.findMany({
      where: { meetingId },
      orderBy: { startTime: "desc" },
      take: 15,
    });

    if (transcripts.length === 0) return [];

    // Reverse to chronological order (ascending by time) so AI receives sequence properly
    transcripts.reverse();

    const textBlock = transcripts
      .map((t) => `${t.speakerName}: ${t.content}`)
      .join("\n");

    // 2. Trigger decisions and tasks analyzers in parallel
    const [decisions, tasks] = await Promise.all([
      detectRealTimeDecisions(textBlock),
      detectRealTimeTasks(textBlock),
    ]);

    const newEvents: any[] = [];

    // 3. Process decisions and prevent duplicates
    for (const d of decisions) {
      if (d.confidence < 0.6) continue;

      const exists = await prisma.meetingEvent.findFirst({
        where: {
          meetingId,
          type: "DECISION_DETECTED",
          content: d.content,
        },
      });

      if (!exists) {
        const ev = await prisma.meetingEvent.create({
          data: {
            meetingId,
            type: "DECISION_DETECTED",
            content: d.content,
            confidence: d.confidence,
          },
        });
        newEvents.push(ev);
      }
    }

    // 4. Process tasks and prevent duplicates
    for (const t of tasks) {
      if (t.confidence < 0.6) continue;

      const exists = await prisma.meetingEvent.findFirst({
        where: {
          meetingId,
          type: "TASK_DETECTED",
          content: t.title,
        },
      });

      if (!exists) {
        const details = `Assignee: ${t.assignedTo || "Unassigned"}${t.deadline ? `, Due: ${t.deadline}` : ""}`;
        const ev = await prisma.meetingEvent.create({
          data: {
            meetingId,
            type: "TASK_DETECTED",
            content: t.title,
            confidence: t.confidence,
            metadata: {
              assignedTo: t.assignedTo,
              deadline: t.deadline,
              details,
            },
          },
        });
        newEvents.push(ev);
      }
    }

    // 5. Check last transcript segment for questions or key moments (heuristics check)
    const lastSegment = transcripts[transcripts.length - 1];
    
    // Detect Question
    if (lastSegment.content.trim().endsWith("?")) {
      const exists = await prisma.meetingEvent.findFirst({
        where: {
          meetingId,
          type: "QUESTION",
          content: lastSegment.content,
        },
      });

      if (!exists) {
        const ev = await prisma.meetingEvent.create({
          data: {
            meetingId,
            type: "QUESTION",
            content: lastSegment.content,
            confidence: 1.0,
            metadata: {
              speaker: lastSegment.speakerName,
            },
          },
        });
        newEvents.push(ev);
      }
    }

    // Detect Important Highlight Point
    const lowerContent = lastSegment.content.toLowerCase();
    const isImportantText = 
      lowerContent.includes("important") || 
      lowerContent.includes("remember that") || 
      lowerContent.includes("key point") || 
      lowerContent.includes("crucial");

    if (isImportantText) {
      const exists = await prisma.meetingEvent.findFirst({
        where: {
          meetingId,
          type: "IMPORTANT_POINT",
          content: lastSegment.content,
        },
      });

      if (!exists) {
        const ev = await prisma.meetingEvent.create({
          data: {
            meetingId,
            type: "IMPORTANT_POINT",
            content: lastSegment.content,
            confidence: 0.9,
            metadata: {
              speaker: lastSegment.speakerName,
            },
          },
        });
        newEvents.push(ev);
      }
    }

    if (newEvents.length > 0) {
      console.log(`[Event Processor] Detected ${newEvents.length} new live AI events for meeting: ${meetingId}`);
    }

    return newEvents;
  } catch (error) {
    console.error("[Event Processor] Running real-time context analysis failed:", error);
    return [];
  }
}
