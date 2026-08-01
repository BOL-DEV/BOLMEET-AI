import { Buffer } from "buffer";
import { SCREENSHOT_ANALYSIS_SYSTEM_INSTRUCTION, buildUserPrompt } from "./prompts";
import { AIGateway } from "../gateway/ai-gateway";

export interface VisionAnalysisResult {
  description: string;
  topics: string[];
  importantElements: string[];
  relatedDiscussion: string;
}

/**
 * Sends a screenshot buffer and recent transcript context to the AI Gateway
 * and returns structured JSON analysis of the slide/dashboard/screen share visual-verbal state.
 */
export async function analyzeScreenshot(
  meetingTitle: string,
  transcriptContext: string,
  imageBuffer: Buffer
): Promise<VisionAnalysisResult> {
  const userPrompt = buildUserPrompt(meetingTitle, transcriptContext);
  const promptText = `${SCREENSHOT_ANALYSIS_SYSTEM_INSTRUCTION}\n\n${userPrompt}`;

  console.log(`[Vision Service] Sending vision request to AI Gateway for meeting context: "${meetingTitle}"`);

  const gateway = AIGateway.getInstance();
  const response = await gateway.vision(imageBuffer, promptText, {
    mimeType: "image/jpeg",
  });

  const textOutput = response.text;

  if (!textOutput) {
    throw new Error("No analysis text output returned from AI Gateway");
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
