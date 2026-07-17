import { cleanAndParseJSON } from "../utils";

/**
 * Detects real-time action items, tasks, assignees, and deadlines from live meeting dialogues.
 */
export async function detectRealTimeTasks(
  transcriptText: string
): Promise<Array<{ title: string; assignedTo: string | null; deadline: string | null; confidence: number }>> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[Realtime Tasks] GEMINI_API_KEY is not configured.");
    return [];
  }

  const prompt = `You are a real-time meeting AI assistant. Read this dialogue snippet:
"${transcriptText}"

Identify if any explicit or self-committed action items or tasks were assigned. Identify task owners (names) and deadlines if available.
Return a JSON array of objects with the fields:
- title: string (the task description)
- assignedTo: string | null
- deadline: string | null
- confidence: number (from 0.0 to 1.0)
If no tasks are detected, return an empty array []. Output raw JSON only. Do not wrap in markdown.`;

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
      console.error("[Realtime Tasks] Gemini API failed:", errText);
      return [];
    }

    const data = await res.json();
    const output = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!output) return [];

    const parsed = cleanAndParseJSON(output);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("[Realtime Tasks] Detection failed:", err);
    return [];
  }
}
