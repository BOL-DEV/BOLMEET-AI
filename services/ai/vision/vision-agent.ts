import { cleanAndParseJSON } from "../utils";
import { AIGateway } from "../gateway/ai-gateway";

export interface VisionAgentResult {
  description: string;
  extractedText: string;
  visualType: string;
  confidence: number;
}

/**
 * Multimodal Vision AI Agent.
 * Analyzes active screenshare screenshots to extract structured UI elements, OCR texts, slide content, and classification types.
 */
export async function analyzeShareScreenshot(
  imageBuffer: Buffer,
  transcriptContext: string
): Promise<VisionAgentResult> {
  const prompt = `You are a multimodal meeting vision assistant. Analyze the attached screenshot of an active meeting screen share.
Determine the visual type (e.g., SLIDESHOW, SOURCE_CODE, BROWSER_UI, ANALYTICS_DASHBOARD, DOCUMENT, DIAGRAM, UNKNOWN).
Perform OCR to extract key visible text.
Summarize the visual content in detail.

Provide recent conversation context for guidance:
"${transcriptContext || "No transcripts available."}"

Output a JSON object matching this schema:
{
  "description": "A detailed, professional summary of what is displayed in the screenshot.",
  "extractedText": "All important text or labels readable in the image (comma separated or raw text blocks).",
  "visualType": "The classified type (SLIDESHOW, SOURCE_CODE, BROWSER_UI, ANALYTICS_DASHBOARD, DOCUMENT, DIAGRAM, UNKNOWN)",
  "confidence": 0.95
}
Output raw JSON only. Do not wrap in markdown code blocks.`;

  console.log(`[Vision Agent] Performing screenshot analysis via AI Gateway...`);

  try {
    const gateway = AIGateway.getInstance();
    const response = await gateway.vision(imageBuffer, prompt, {
      mimeType: "image/jpeg",
    });

    const output = response.text;
    if (!output) throw new Error("Empty candidate text returned from AI Gateway");

    const parsed = cleanAndParseJSON(output);
    return {
      description: parsed.description || "No visual description.",
      extractedText: parsed.extractedText || "",
      visualType: parsed.visualType || "UNKNOWN",
      confidence: typeof parsed.confidence === "number" ? parsed.confidence : 1.0,
    };
  } catch (err) {
    console.error("[Vision Agent] Failed to analyze screenshot:", err);
    return {
      description: "Visual analysis was bypassed due to API error.",
      extractedText: "",
      visualType: "UNKNOWN",
      confidence: 0.5,
    };
  }
}
