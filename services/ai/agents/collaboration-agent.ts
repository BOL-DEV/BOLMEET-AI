import { prisma } from "@/lib/prisma";
import { buildMeetingReportContext } from "../context/meeting-context";
import { COLLABORATION_SYSTEM_INSTRUCTION, buildCollaborationUserPrompt } from "../prompts/collaboration-prompt";
import { cleanAndParseJSON } from "../utils";
import { ingestMeetingMemories } from "../memory/ingestion";

export interface GeneratedCollaboration {
  teamUpdate: string;
  slackMessage: string;
  emailSummary: string;
}

/**
 * Sends meeting context (summary, decisions, tasks, participants) to the Gemini model and returns collaboration content.
 */
export async function generateMeetingCollaboration(context: any, tone: string = "Professional"): Promise<GeneratedCollaboration> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables");
  }

  const userPrompt = buildCollaborationUserPrompt(context, tone);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`;

  console.log(`[Collaboration Agent] Generating collaboration communications for "${context.title}" (${context.meetingId}) in tone: ${tone}...`);

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: userPrompt },
          ],
        },
      ],
      systemInstruction: {
        parts: [
          { text: COLLABORATION_SYSTEM_INSTRUCTION },
        ],
      },
      generationConfig: {
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[Collaboration Agent] Gemini API request failed:", errorText);
    throw new Error(`Gemini API request failed: ${errorText}`);
  }

  const data = await response.json();
  const textOutput = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!textOutput) {
    throw new Error("No collaboration candidate text returned from Gemini API");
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
    throw new Error("Failed to parse structured JSON collaboration from Gemini Agent");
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
