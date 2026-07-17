import { prisma } from "@/lib/prisma";
import { buildMeetingReportContext } from "../context/meeting-context";
import { REPORT_SYSTEM_INSTRUCTION, buildReportUserPrompt } from "../prompts/report-prompt";
import { generateAndSaveDecisions } from "./decision-agent";
import { cleanAndParseJSON } from "../utils";

export interface GeneratedReport {
  summary: string;
  topics: string[];
  keyPoints: string[];
  visualInsights: string[];
}

/**
 * Sends meeting context to Gemini API (gemini-3.5-flash) and returns a structured report in JSON format.
 */
export async function generateMeetingReport(context: any): Promise<GeneratedReport> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables");
  }

  const userPrompt = buildReportUserPrompt(context);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`;

  console.log(`[Report Agent] Generating report for meeting "${context.title}" (${context.meetingId})...`);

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
          { text: REPORT_SYSTEM_INSTRUCTION },
        ],
      },
      generationConfig: {
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[Report Agent] Gemini API request failed:", errorText);
    throw new Error(`Gemini API request failed: ${errorText}`);
  }

  const data = await response.json();
  const textOutput = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!textOutput) {
    throw new Error("No report candidate text returned from Gemini API");
  }

  try {
    const parsed = cleanAndParseJSON(textOutput);
    return {
      summary: parsed.summary || "No summary generated.",
      topics: Array.isArray(parsed.topics) ? parsed.topics : [],
      keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
      visualInsights: Array.isArray(parsed.visualInsights) ? parsed.visualInsights : [],
    };
  } catch (error) {
    console.error("[Report Agent] Failed to parse candidate JSON output:", textOutput);
    throw new Error("Failed to parse structured JSON report from Gemini Agent");
  }
}

/**
 * Helper to retry a function with exponential backoff.
 */
async function retryWithBackoff<T>(fn: () => Promise<T>, retries = 3, delay = 2000): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (retries <= 0) throw error;
    console.warn(`[AI Retry Strategy] Job failed, retrying in ${delay}ms... (${retries} retries left). Error:`, error);
    await new Promise((resolve) => setTimeout(resolve, delay));
    return retryWithBackoff(fn, retries - 1, delay * 2);
  }
}

/**
 * Builds meeting context, calls the Gemini agent, and persists the generated report to the database.
 * Includes user notification triggers and retry strategies for production readiness.
 */
export async function generateAndSaveReport(meetingId: string): Promise<GeneratedReport> {
  // Fetch meeting metadata first
  const meeting = await prisma.meeting.findUnique({
    where: { id: meetingId },
    select: { hostId: true, title: true },
  });

  const hostId = meeting?.hostId;
  const meetingTitle = meeting?.title || "Untitled Meeting";

  try {
    const reportData = await retryWithBackoff(async () => {
      const context = await buildMeetingReportContext(meetingId);
      const report = await generateMeetingReport(context);

      // Persist to database
      await prisma.meetingReport.upsert({
        where: { meetingId },
        create: {
          meetingId,
          summary: report.summary,
          topics: report.topics,
          keyPoints: report.keyPoints,
          visualInsights: report.visualInsights,
        },
        update: {
          summary: report.summary,
          topics: report.topics,
          keyPoints: report.keyPoints,
          visualInsights: report.visualInsights,
        },
      });

      return report;
    });

    console.log(`[Report Agent] Successfully persisted report to DB for meeting: ${meetingId}`);

    // Trigger Decision Agent chain (also resilient)
    try {
      await retryWithBackoff(() => generateAndSaveDecisions(meetingId), 2, 1500);
    } catch (decisionErr) {
      console.error(`[Report Agent] Background decision extraction failed for ${meetingId}:`, decisionErr);
    }

    // Success Notification for the host
    if (hostId) {
      await prisma.notification.create({
        data: {
          userId: hostId,
          title: "AI Analysis Complete",
          message: `Successfully generated intelligence reports and action items for meeting: "${meetingTitle}".`,
          type: "SUCCESS",
        },
      });
    }

    return reportData;
  } catch (error: any) {
    console.error(`[Report Agent] Failed to build/generate report for meeting ${meetingId}:`, error);

    // Error Notification for the host
    if (hostId) {
      await prisma.notification.create({
        data: {
          userId: hostId,
          title: "AI Analysis Failed",
          message: `Could not compile intelligence report for meeting: "${meetingTitle}". Reason: ${error.message || "Unknown error"}`,
          type: "WARNING",
        },
      });
    }

    throw error;
  }
}
