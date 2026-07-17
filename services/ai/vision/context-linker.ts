import { prisma } from "@/lib/prisma";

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

    // 3. Query Gemini to link visual description with transcript dialog
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      // Mock correlation helper
      const lastLine = matchedTranscripts[matchedTranscripts.length - 1]?.content || "";
      return {
        linkedInsight: `Demonstrated: "${visualDescription.slice(0, 70)}..." directly matching the discussion around "${lastLine.slice(0, 50)}...".`,
        matchedTranscripts,
      };
    }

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

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });

    let linkedInsight = "";
    if (res.ok) {
      const data = await res.json();
      linkedInsight = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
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
