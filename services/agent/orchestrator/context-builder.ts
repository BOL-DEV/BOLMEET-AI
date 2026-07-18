import { prisma } from "@/lib/prisma";
import { AgentContext } from "../types";
import { searchMemories } from "../../ai/memory/retrieval";

export interface StandardizedReasoningContext {
  organizationId: string;
  organizationName: string;
  meetingId?: string | null;
  meetingTitle?: string;
  transcriptCount: number;
  transcriptSnippet: string;
  screenshotCount: number;
  screenshotSummary: string;
  retrievedMemories: string[];
}

export async function buildStandardizedContext(
  inputs: Record<string, any>,
  context: AgentContext
): Promise<StandardizedReasoningContext> {
  const organizationId = context.organizationId;
  const meetingId = inputs.meetingId || context.meetingId || null;

  // 1. Fetch organization details
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { name: true },
  });
  const organizationName = org?.name || "Unknown Organization";

  let meetingTitle = "";
  let transcriptSnippet = "No transcripts available.";
  let transcriptCount = 0;
  let screenshotSummary = "No screenshares or visual insights captured.";
  let screenshotCount = 0;
  let retrievedMemories: string[] = [];

  // 2. Fetch meeting context if present
  if (meetingId) {
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
      select: { title: true },
    });
    meetingTitle = meeting?.title || "Unnamed Meeting";

    // Transcripts
    const transcripts = await prisma.transcript.findMany({
      where: { meetingId },
      orderBy: { startTime: "asc" },
      select: { speakerName: true, content: true },
      take: 20,
    });
    transcriptCount = await prisma.transcript.count({ where: { meetingId } });
    if (transcripts.length > 0) {
      transcriptSnippet = transcripts.map(t => `[${t.speakerName}]: ${t.content}`).join("\n");
    }

    // Screenshots / visual contexts
    const visuals = await prisma.visualContext.findMany({
      where: { meetingId },
      select: { description: true, topics: true },
      take: 5,
    });
    screenshotCount = await prisma.visualContext.count({ where: { meetingId } });
    if (visuals.length > 0) {
      screenshotSummary = visuals.map((v, i) => `Frame #${i+1}: ${v.description} (Topics: ${JSON.stringify(v.topics)})`).join("\n");
    }
  }

  // 3. Search memories if a search query is present in inputs
  if (inputs.query) {
    try {
      const memories = await searchMemories(inputs.query, organizationId, 3);
      retrievedMemories = memories.map(m => `Source: ${m.sourceType} | Content: ${m.content}`);
    } catch (e) {
      // Ignore query lookup errors silently in test setups
    }
  }

  return {
    organizationId,
    organizationName,
    meetingId,
    meetingTitle,
    transcriptCount,
    transcriptSnippet,
    screenshotCount,
    screenshotSummary,
    retrievedMemories,
  };
}
