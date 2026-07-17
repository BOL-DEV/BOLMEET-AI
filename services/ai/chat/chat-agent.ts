import { buildChatContextPrompt } from "./context-builder";
import { searchMemories } from "../memory/retrieval";

export const CHAT_SYSTEM_INSTRUCTION = `You are BOLMEET AI Brain, a senior full-stack AI teammate specializing in organization memory retrieval. 
Your goal is to answer queries using retrieved context. Cite matching decisions, summaries, and transcript segments clearly.`;

/**
 * Initiates a streaming connection to Gemini Generative API.
 */
export async function getGeminiChatStream(userPrompt: string): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  // Use gemini-2.5-flash for speed and low latency in chat streaming
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?key=${apiKey}`;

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
          { text: CHAT_SYSTEM_INSTRUCTION },
        ],
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[Chat Agent] Gemini API Request failed:", errorText);
    throw new Error(`Gemini Stream Request failed: ${errorText}`);
  }

  return response;
}
