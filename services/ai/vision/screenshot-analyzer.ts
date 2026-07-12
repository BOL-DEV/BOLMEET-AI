import { Buffer } from "buffer";
import { SCREENSHOT_ANALYSIS_SYSTEM_INSTRUCTION, buildUserPrompt } from "./prompts";

export interface VisionAnalysisResult {
  description: string;
  topics: string[];
  importantElements: string[];
  relatedDiscussion: string;
}

/**
 * Sends a screenshot buffer and recent transcript context to Gemini 1.5 Flash
 * and returns structured JSON analysis of the slide/dashboard/screen share visual-verbal state.
 */
export async function analyzeScreenshot(
  meetingTitle: string,
  transcriptContext: string,
  imageBuffer: Buffer
): Promise<VisionAnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables");
  }

  const base64Image = imageBuffer.toString("base64");
  const userPrompt = buildUserPrompt(meetingTitle, transcriptContext);

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`;

  console.log(`[Vision Service] Sending request to Gemini for meeting context: "${meetingTitle}"`);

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
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: base64Image,
              },
            },
          ],
        },
      ],
      systemInstruction: {
        parts: [
          { text: SCREENSHOT_ANALYSIS_SYSTEM_INSTRUCTION },
        ],
      },
      generationConfig: {
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini Vision API request failed: ${errorText}`);
  }

  const data = await response.json();
  const textOutput = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!textOutput) {
    throw new Error("No analysis candidate text returned from Gemini Vision model");
  }

  try {
    const parsed = JSON.parse(textOutput.trim());
    return {
      description: parsed.description || "No visual description available.",
      topics: parsed.topics || [],
      importantElements: parsed.importantElements || [],
      relatedDiscussion: parsed.relatedDiscussion || "No verbal correlation analyzed.",
    };
  } catch (error) {
    console.error("[Vision Service] Failed to parse candidate JSON output: ", textOutput);
    throw new Error("Failed to parse structured JSON from Vision model");
  }
}
