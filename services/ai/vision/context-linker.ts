import { prisma } from "@/lib/prisma";
import { AIGateway } from "../gateway/ai-gateway";

export interface LinkedInsightResult {
  linkedInsight: string;
  matchedTranscripts: Array<{ speakerName: string; content: string; time: number }>;
}

/**
 * Visual-Transcript Context Linker.
 * Semantically correlates screenshare visuals with what was spoken at that exact moment.
 */
export async function linkVisualWithTranscript(
  meetingId: string,
  visualDescription: string,
  extractedText: string,
  timestamp: Date
): Promise<LinkedInsightResult> {
  const defaultResult: LinkedInsightResult = {
    linkedInsight: "Visual content presented with no correlating conversation.",
    matchedTranscripts: [],
  };

  try {
    // 1. Fetch meeting starting timestamp to calculate elapsed seconds
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
      select: { startedAt: true },
    });

    let elapsedSeconds = 0;
    if (meeting?.startedAt) {
      elapsedSeconds = (timestamp.getTime() - meeting.startedAt.getTime()) / 1000;
    }

    // 2. Query transcripts in the ±60-second window
    let matchedDbTranscripts = await prisma.transcript.findMany({
      where: {
        meetingId,
        startTime: {
          gte: Math.max(0, elapsedSeconds - 60),
          lte: elapsedSeconds + 60,
        },
      },
      orderBy: { startTime: "asc" },
    });

    // Fallback: If no transcripts are recorded in that window, fetch the last 6 transcripts
    if (matchedDbTranscripts.length === 0) {
      matchedDbTranscripts = await prisma.transcript.findMany({
        where: { meetingId },
        orderBy: { createdAt: "desc" },
        take: 6,
      });
      // Reverse to chronological order
      matchedDbTranscripts.reverse();
    }

    if (matchedDbTranscripts.length === 0) {
      return defaultResult;
    }

    const matchedTranscripts = matchedDbTranscripts.map((t) => ({
      speakerName: t.speakerName,
      content: t.content,
      time: t.startTime,
    }));

    const transcriptSnippet = matchedTranscripts
      .map((t) => `${t.speakerName}: "${t.content}"`)
      .join("\n");

    // 3. Query AI Gateway to link visual description with transcript dialog
    const prompt = `You are a meeting context correlation assistant. Connect visual slide contents with spoken transcripts.
Visual Description:
"${visualDescription}"

Extracted Text (OCR):
"${extractedText}"

Verbal Transcript Dialogue:
"${transcriptSnippet}"

Provide a single concise sentence (max 25 words) linking the visual context with the conversation context. 
Example: "The presenter showed a system database schema diagram while the team discussed PostgreSQL tables and prisma migrations."
Return the concise sentence text directly. Do not wrap in markdown or quotes.`;

    let linkedInsight = "";
    try {
      const gateway = AIGateway.getInstance();
      const response = await gateway.generate(prompt);
      linkedInsight = response.text?.trim() || "";
    } catch (err) {
      console.warn("[Context Linker] AI Gateway generation failed:", err);
    }

    if (!linkedInsight) {
      linkedInsight = `Presented visual layouts matching discussion: "${matchedTranscripts[0]?.content.slice(0, 50)}..."`;
    }

    return {
      linkedInsight,
      matchedTranscripts,
    };
  } catch (err) {
    console.error("[Context Linker] Correlation failed:", err);
    return defaultResult;
  }
}
