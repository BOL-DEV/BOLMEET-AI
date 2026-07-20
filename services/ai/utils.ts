/**
 * Cleans the model output text by stripping markdown code blocks
 * (like ```json ... ```) and extracts the valid JSON payload.
 */
export function cleanAndParseJSON(text: string): any {
  let cleanText = text.trim();

  // 1. Strip markdown code block wrapping
  if (cleanText.startsWith("```")) {
    const firstLineBreak = cleanText.indexOf("\n");
    if (firstLineBreak !== -1) {
      cleanText = cleanText.substring(firstLineBreak).trim();
    }
    if (cleanText.endsWith("```")) {
      cleanText = cleanText.substring(0, cleanText.length - 3).trim();
    }
  }

  // 2. Locate boundaries of JSON object or array to ignore conversational preamble/postscriptssss
  const firstCurly = cleanText.indexOf("{");
  const firstSquare = cleanText.indexOf("[");

  let jsonStart = -1;
  let jsonEnd = -1;

  if (firstCurly !== -1 && (firstSquare === -1 || firstCurly < firstSquare)) {
    jsonStart = firstCurly;
    jsonEnd = cleanText.lastIndexOf("}");
  } else if (firstSquare !== -1) {
    jsonStart = firstSquare;
    jsonEnd = cleanText.lastIndexOf("]");
  }

  if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
    cleanText = cleanText.substring(jsonStart, jsonEnd + 1);
  }

  return JSON.parse(cleanText);
}
