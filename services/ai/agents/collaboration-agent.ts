import { prisma } from "@/lib/prisma";
import { buildMeetingReportContext } from "../context/meeting-context";
import { COLLABORATION_SYSTEM_INSTRUCTION, buildCollaborationUserPrompt } from "../prompts/collaboration-prompt";
import { cleanAndParseJSON } from "../utils";
import { ingestMeetingMemories } from "../memory/ingestion";

import { QwenProvider } from "../providers/qwen/client";

const qwen = new QwenProvider();

export interface GeneratedCollaboration {
  teamUpdate: string;
  slackMessage: string;
  emailSummary: string;
}

/**
 * Sends meeting context to Qwen (with self-healing Gemini fallback) and returns collaboration communications in JSON format.
 */
export async function generateMeetingCollaboration(context: any, tone: string = "Professional"): Promise<GeneratedCollaboration> {
  const userPrompt = buildCollaborationUserPrompt(context, tone);

  console.log(`[Collaboration Agent] Generating collaboration communications via Qwen for "${context.title}" (${context.meetingId}) in tone: ${tone}...`);

  const textOutput = await qwen.chat([
    { role: "system", content: COLLABORATION_SYSTEM_INSTRUCTION },
    { role: "user", content: userPrompt }
  ], {
    responseMimeType: "application/json"
  });

  if (!textOutput) {
    throw new Error("No collaboration candidate text returned from Qwen API");
  }

  try {
    const parsed = cleanAndParseJSON(textOutput);
    return {
      teamUpdate: parsed.teamUpdate || "No team update generated.",
      slackMessage: parsed.slackMessage || "No slack update generated.",
      emailSummary: parsed.emailSummary || "No email summary generated.",
    };
  } catch (error) {
    console.error("[Collaboration Agent] Failed to parse candidate JSON output:", textOutput);
    throw new Error("Failed to parse structured JSON collaboration from Qwen Agent");
  }
}

/**
 * Orchestrates fetching context, invoking the Collaboration Agent, and saving the generated results to the database.
 */
export async function generateAndSaveCollaboration(meetingId: string, tone: string = "Professional"): Promise<GeneratedCollaboration> {
  try {
    // 1. Fetch standard context
    const reportContext = await buildMeetingReportContext(meetingId);

    // 2. Fetch report
    const report = await prisma.meetingReport.findUnique({
      where: { meetingId },
    });

    // 3. Fetch decisions
    const decisions = await prisma.decision.findMany({
      where: { meetingId },
    });

    // 4. Fetch tasks
    const tasks = await prisma.task.findMany({
      where: { meetingId },
    });

    const fullContext = {
      ...reportContext,
      report,
      decisions,
      tasks,
    };

    // 5. Generate collaboration formats
    const coll = await generateMeetingCollaboration(fullContext, tone);

    // 6. Save to database using the MeetingFollowUp table (mapping columns directly)
    await prisma.meetingFollowUp.upsert({
      where: { meetingId },
      create: {
        meetingId,
        emailContent: coll.emailSummary,
        slackContent: coll.slackMessage,
        internalUpdate: coll.teamUpdate,
      },
      update: {
        emailContent: coll.emailSummary,
        slackContent: coll.slackMessage,
        internalUpdate: coll.teamUpdate,
      },
    });

    console.log(`[Collaboration Agent] Successfully saved collaboration updates for meeting: ${meetingId}`);

    // 7. Trigger Memory Ingestion Pipeline
    try {
      await ingestMeetingMemories(meetingId);
    } catch (ingErr) {
      console.error(`[Collaboration Agent] Background memory ingestion failed for ${meetingId}:`, ingErr);
    }

    return coll;
  } catch (error) {
    console.error(`[Collaboration Agent] Failed to generate/save collaboration updates for meeting ${meetingId}:`, error);
    throw error;
  }
}
