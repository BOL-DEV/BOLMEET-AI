import { prisma } from "../../../lib/prisma";

export interface SaveTranscriptArgs {
  meetingId: string;
  speakerName: string;
  content: string;
  startTime: number;
  endTime: number;
  confidence: number;
}

export async function processAndSaveTranscript({
  meetingId,
  speakerName,
  content,
  startTime,
  endTime,
  confidence,
}: SaveTranscriptArgs) {
  const cleanedContent = content.trim();
  if (!cleanedContent) return null;

  try {
    const transcript = await prisma.transcript.create({
      data: {
        meetingId,
        speakerName,
        content: cleanedContent,
        startTime,
        endTime,
        confidence,
      },
    });
    return transcript;
  } catch (error) {
    console.error("Error saving transcript segment to database:", error);
    return null;
  }
}
