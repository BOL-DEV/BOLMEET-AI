import { cleanAndParseJSON } from "../utils";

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
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("[Vision Agent] GEMINI_API_KEY is not configured.");
    return {
      description: "Vision key not configured. Mock output active.",
      extractedText: "Mock OCR: No text extracted.",
      visualType: "UNKNOWN",
      confidence: 1.0,
    };
  }

  const base64Image = imageBuffer.toString("base64");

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
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: base64Image,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[Vision Agent] API request failed:", errText);
      throw new Error(`Gemini request failed: ${errText}`);
    }

    const data = await res.json();
    const output = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!output) throw new Error("Empty candidate list returned");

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
