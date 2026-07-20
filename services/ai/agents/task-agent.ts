import { prisma } from "@/lib/prisma";
import { buildMeetingReportContext } from "../context/meeting-context";
import { TASK_SYSTEM_INSTRUCTION, buildTaskUserPrompt } from "../prompts/task-prompt";
import { cleanAndParseJSON } from "../utils";
import { generateAndSaveCollaboration } from "./collaboration-agent";

import { QwenProvider } from "../providers/qwen/client";

const qwen = new QwenProvider();

export interface ExtractedTask {
  title: string;
  description: string;
  assignedTo: string | null;
  deadline: string | null;
  confidence: number;
}

/**
 * Sends meeting context (transcripts, reports, decisions) to Qwen (with self-healing Gemini fallback) and returns a list of tasks.
 */
export async function generateMeetingTasks(context: any): Promise<ExtractedTask[]> {
  const userPrompt = buildTaskUserPrompt(context);

  console.log(`[Task Agent] Extracting action items via Qwen for meeting "${context.title}" (${context.meetingId})...`);

  const textOutput = await qwen.chat([
    { role: "system", content: TASK_SYSTEM_INSTRUCTION },
    { role: "user", content: userPrompt }
  ], {
    responseMimeType: "application/json"
  });

  if (!textOutput) {
    throw new Error("No task candidate text returned from Qwen API");
  }

  try {
    const parsed = cleanAndParseJSON(textOutput);
    const arrayOutput = Array.isArray(parsed) ? parsed : [];
    
    return arrayOutput.map((item: any) => ({
      title: item.title || "Action Item",
      description: item.description || "",
      assignedTo: item.assignedTo || null,
      deadline: item.deadline || null,
      confidence: typeof item.confidence === "number" ? item.confidence : 1.0,
    }));
  } catch (error) {
    console.error("[Task Agent] Failed to parse candidate JSON output:", textOutput);
    throw new Error("Failed to parse structured JSON tasks from Qwen Agent");
  }
}

/**
 * Orchestrates fetching context, invoking the Task Agent, and saving the extracted action items to the database.
 */
export async function generateAndSaveTasks(meetingId: string): Promise<ExtractedTask[]> {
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

    const fullContext = {
      ...reportContext,
      report,
      decisions,
    };

    // 4. Extract tasks
    const tasks = await generateMeetingTasks(fullContext);

    // 5. Save to database in transaction (delete old tasks first)
    await prisma.$transaction([
      prisma.task.deleteMany({
        where: { meetingId },
      }),
      prisma.task.createMany({
        data: tasks.map((t) => ({
          meetingId,
          title: t.title,
          description: t.description,
          assignedTo: t.assignedTo,
          deadline: t.deadline,
          status: "TODO",
          confidence: t.confidence,
        })),
      }),
    ]);

    console.log(`[Task Agent] Successfully saved ${tasks.length} tasks for meeting: ${meetingId}`);

    // Trigger Collaboration Agent chain
    try {
      await generateAndSaveCollaboration(meetingId);
    } catch (collErr) {
      console.error(`[Task Agent] Background collaboration generation failed for ${meetingId}:`, collErr);
    }

    return tasks;
  } catch (error) {
    console.error(`[Task Agent] Failed to generate/save tasks for meeting ${meetingId}:`, error);
    throw error;
  }
}
