import { prisma } from "@/lib/prisma";
import { runRealTimeAIProcessor } from "../ai/realtime/event-processor";

/**
 * Live Transcripts Ingestion Stream.
 * Filters transcript logs for trigger keywords and handles batch execution to optimize Gemini API cost.
 */
export async function handleNewTranscriptSegment(meetingId: string, segment: any) {
  try {
    const text = segment.content.toLowerCase();
    
    // 1. Evaluate Trigger Keywords (semantic indicators)
    const hasTriggerKeywords = 
      text.includes("decid") || 
      text.includes("agree") || 
      text.includes("choos") ||
      text.includes("approv") ||
      text.includes("will do") ||
      text.includes("i'll") ||
      text.includes("action item") ||
      text.includes("task") ||
      text.includes("assign") ||
      text.includes("deadline") ||
      text.includes("?") ||
      text.includes("question") ||
      text.includes("important") ||
      text.includes("remember that") ||
      text.includes("crucial");

    // 2. Evaluate Batch Threshold Limit (runs every 8 finalized segments)
    const count = await prisma.transcript.count({
      where: { meetingId },
    });

    const isBatchTrigger = count % 8 === 0;

    // 3. Trigger Real-time AI processor
    if (hasTriggerKeywords || isBatchTrigger) {
      console.log(`[Transcript Stream] Triggering Live AI copilot for meeting ${meetingId}. Reason: ${hasTriggerKeywords ? "Keyword matched" : "Batch limit reached"}`);
      return await runRealTimeAIProcessor(meetingId);
    }

    return [];
  } catch (error) {
    console.error("[Transcript Stream] Live segment scheduling failed:", error);
    return [];
  }
}
