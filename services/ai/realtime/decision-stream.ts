import { cleanAndParseJSON, callGeminiWithQwenFallback } from "../utils";

/**
 * Detects real-time choices, agreements, approvals, and commitments from live meeting dialogues.
 */
export async function detectRealTimeDecisions(
  transcriptText: string
): Promise<Array<{ content: string; confidence: number }>> {
  const prompt = `You are a real-time meeting AI assistant. Read this dialogue snippet:
"${transcriptText}"

Identify if any concrete decisions, agreements, approvals, or commitments were finalized. Ignore suggestions, questions, or proposed options that are not yet agreed upon.
Return a JSON array of objects with the fields:
- content: string (the decision description)
- confidence: number (from 0.0 to 1.0)
If no decisions are concluded, return an empty array []. Output raw JSON only. Do not wrap in markdown.`;

  try {
    const output = await callGeminiWithQwenFallback(prompt, "gemini-3.5-flash", true);
    if (!output) return [];

    const parsed = cleanAndParseJSON(output);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("[Realtime Decisions] Detection failed:", err);
    return [];
  }
}
