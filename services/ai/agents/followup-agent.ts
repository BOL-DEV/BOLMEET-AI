import { prisma } from "@/lib/prisma";
import { buildMeetingReportContext } from "../context/meeting-context";
import { FOLLOWUP_SYSTEM_INSTRUCTION, buildFollowUpUserPrompt } from "../prompts/followup-prompt";
import { cleanAndParseJSON } from "../utils";
import { AIGateway } from "../gateway/ai-gateway";

export interface GeneratedFollowUp {
  emailSummary: string;
  slackMessage: string;
  internalUpdate: string;
}

/**
 * Sends meeting context (summary, decisions, tasks, participants) to the AI Gateway and returns follow-up content.
 */
export async function generateMeetingFollowUp(context: any, tone: string = "Professional"): Promise<GeneratedFollowUp> {
  const userPrompt = buildFollowUpUserPrompt(context, tone);
  console.log(`[Follow-up Agent] Generating post-meeting communications via AI Gateway for "${context.title}" (${context.meetingId}) in tone: ${tone}...`);

  const gateway = AIGateway.getInstance();
  const response = await gateway.generate(userPrompt, {
    systemInstruction: FOLLOWUP_SYSTEM_INSTRUCTION,
    responseMimeType: "application/json",
  });

  const textOutput = response.text;

  if (!textOutput) {
    throw new Error("No follow-up text output returned from AI Gateway");
  }

  try {
    const parsed = cleanAndParseJSON(textOutput);
    return {
      emailSummary: parsed.emailSummary || "No email summary generated.",
      slackMessage: parsed.slackMessage || "No slack update generated.",
      internalUpdate: parsed.internalUpdate || "No internal documentation generated.",
    };
  } catch (error) {
    console.error("[Follow-up Agent] Failed to parse candidate JSON output:", textOutput);
    throw new Error("Failed to parse structured JSON follow-up from AI Agent");
  }
}

/**
 * Orchestrates fetching context, invoking the Follow-up Agent, and saving the generated follow-ups to the database.
 */
export async function generateAndSaveFollowUp(meetingId: string, tone: string = "Professional"): Promise<GeneratedFollowUp> {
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

    // 5. Generate follow-up formats
    const followUp = await generateMeetingFollowUp(fullContext, tone);

    // 6. Save to database
    await prisma.meetingFollowUp.upsert({
      where: { meetingId },
      create: {
        meetingId,
        emailContent: followUp.emailSummary,
        slackContent: followUp.slackMessage,
        internalUpdate: followUp.internalUpdate,
      },
      update: {
        emailContent: followUp.emailSummary,
        slackContent: followUp.slackMessage,
        internalUpdate: followUp.internalUpdate,
      },
    });

    console.log(`[Follow-up Agent] Successfully saved follow-up updates for meeting: ${meetingId}`);
    return followUp;
  } catch (error) {
    console.error(`[Follow-up Agent] Failed to generate/save follow-up updates for meeting ${meetingId}:`, error);
    throw error;
  }
}
