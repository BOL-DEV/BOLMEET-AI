import { cleanAndParseJSON } from "../utils";

/**
 * Detects real-time choices, agreements, approvals, and commitments from live meeting dialogues.
 */
export async function detectRealTimeDecisions(
  transcriptText: string
): Promise<Array<{ content: string; confidence: number }>> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[Realtime Decisions] GEMINI_API_KEY is not configured.");
    return [];
  }

  const prompt = `You are a real-time meeting AI assistant. Read this dialogue snippet:
"${transcriptText}"

Identify if any concrete decisions, agreements, approvals, or commitments were finalized. Ignore suggestions, questions, or proposed options that are not yet agreed upon.
Return a JSON array of objects with the fields:
- content: string (the decision description)
- confidence: number (from 0.0 to 1.0)
If no decisions are concluded, return an empty array []. Output raw JSON only. Do not wrap in markdown.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[Realtime Decisions] Gemini API failed:", errText);
      return [];
    }

    const data = await res.json();
    const output = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!output) return [];

    const parsed = cleanAndParseJSON(output);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("[Realtime Decisions] Detection failed:", err);
    return [];
  }
}
