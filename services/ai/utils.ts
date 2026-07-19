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

  // 2. Locate boundaries of JSON object or array to ignore conversational preamble/postscript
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

/**
 * Executes a Gemini request with automatic fallback to Qwen completions
 * if Gemini encounters rate-limits (HTTP 429), connection limits, or is unconfigured.
 */
export async function callGeminiWithQwenFallback(
  prompt: string,
  model: string = "gemini-3.5-flash",
  isJson: boolean = false
): Promise<string | null> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: isJson ? { responseMimeType: "application/json" } : undefined,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const output = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (output) return output;
      } else {
        const errText = await res.text();
        console.warn(`[AI Engine] Gemini API failure (${res.status}):`, errText);
      }
    } catch (err) {
      console.warn("[AI Engine] Gemini request connection failed:", err);
    }
  }

  // Fallback to Qwen (DashScope endpoint)
  const qwenKey = process.env.QWEN_API_KEY;
  if (!qwenKey) {
    console.error("[AI Engine] QWEN_API_KEY is not configured. Fallback impossible.");
    return null;
  }

  const qwenUrl = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
  console.log("[AI Engine] Self-healing redirect: Running completions via Qwen API fallback...");
  try {
    const res = await fetch(qwenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${qwenKey}`,
      },
      body: JSON.stringify({
        model: "qwen-plus",
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[AI Engine] Qwen API completions failed:", errText);
      return null;
    }

    const data = await res.json();
    return data.choices?.[0]?.message?.content || null;
  } catch (err) {
    console.error("[AI Engine] Qwen fallback fetch failed:", err);
    return null;
  }
}
