import { prisma } from "@/lib/prisma";
import { buildMeetingReportContext } from "../context/meeting-context";
import { DECISION_SYSTEM_INSTRUCTION, buildDecisionUserPrompt } from "../prompts/decision-prompt";
import { cleanAndParseJSON } from "../utils";
import { generateAndSaveTasks } from "./task-agent";
import { AIGateway } from "../gateway/ai-gateway";

export interface ExtractedDecision {
  decision: string;
  context: string;
  participants: string[];
  timestamp: string;
  confidence: number;
}

/**
 * Sends meeting context (including transcripts and reports) to the AI Gateway and returns a list of decisions.
 */
export async function generateMeetingDecisions(context: any): Promise<ExtractedDecision[]> {
  const userPrompt = buildDecisionUserPrompt(context);
  console.log(`[Decision Agent] Extracting decisions via AI Gateway for meeting "${context.title}" (${context.meetingId})...`);

  const gateway = AIGateway.getInstance();
  const response = await gateway.generate(userPrompt, {
    systemInstruction: DECISION_SYSTEM_INSTRUCTION,
    responseMimeType: "application/json",
  });

  const textOutput = response.text;

  if (!textOutput) {
    throw new Error("No decision candidate text returned from AI Gateway");
  }

  try {
    const parsed = cleanAndParseJSON(textOutput);
    const arrayOutput = Array.isArray(parsed) ? parsed : [];
    
    return arrayOutput.map((item: any) => ({
      decision: item.decision || "Confirmed decision",
      context: item.context || "No context provided",
      participants: Array.isArray(item.participants) ? item.participants : [],
      timestamp: item.timestamp || "00:00",
      confidence: typeof item.confidence === "number" ? item.confidence : 1.0,
    }));
  } catch (error) {
    console.error("[Decision Agent] Failed to parse candidate JSON output:", textOutput);
    throw new Error("Failed to parse structured JSON decisions from AI Agent");
  }
}

/**
 * Orchestrates fetching context, invoking the Decision Agent, and saving the extracted decisions to the database.
 */
export async function generateAndSaveDecisions(meetingId: string): Promise<ExtractedDecision[]> {
  try {
    // 1. Fetch standard context (participants, transcripts, visual contexts)
    const reportContext = await buildMeetingReportContext(meetingId);

    // 2. Fetch already generated report (since decisions are correlated to it)
    const report = await prisma.meetingReport.findUnique({
      where: { meetingId },
    });

    const fullContext = {
      ...reportContext,
      report,
    };

    // 3. Invoke Gemini to extract decisions
    const decisions = await generateMeetingDecisions(fullContext);

    // 4. Save to Database inside transaction (delete existing ones for this meeting first to refresh)
    await prisma.$transaction([
      prisma.decision.deleteMany({
        where: { meetingId },
      }),
      prisma.decision.createMany({
        data: decisions.map((d) => ({
          meetingId,
          content: d.decision,
          context: d.context,
          madeBy: d.participants,
          timestamp: d.timestamp,
          confidence: d.confidence,
          status: "ACTIVE",
        })),
      }),
    ]);

    console.log(`[Decision Agent] Successfully saved ${decisions.length} decisions for meeting: ${meetingId}`);

    // Trigger Task Agent chain
    try {
      await generateAndSaveTasks(meetingId);
    } catch (taskErr) {
      console.error(`[Decision Agent] Background task extraction failed for ${meetingId}:`, taskErr);
    }

    return decisions;
  } catch (error) {
    console.error(`[Decision Agent] Failed to build/extract decisions for meeting ${meetingId}:`, error);
    throw error;
  }
}
