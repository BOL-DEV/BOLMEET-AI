import { AIProvider, AIGenerateOptions, AIChatMessage, AIVisionOptions } from "../types";

export class GeminiProvider implements AIProvider {
  private apiKey: string;
  private baseUrl: string = "https://generativelanguage.googleapis.com/v1beta";
  private defaultModel: string = "gemini-3.5-flash";

  constructor() {
    this.apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!this.apiKey) {
      console.warn("[GeminiProvider] GEMINI_API_KEY is not configured in environment variables.");
    }
  }

  public async generate(prompt: string, options?: AIGenerateOptions): Promise<string> {
    if (!this.apiKey) throw new Error("GEMINI_API_KEY is not configured");

    const model = options?.model || this.defaultModel;
    const url = `${this.baseUrl}/models/${model}:generateContent?key=${this.apiKey}`;
    const body: any = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: options?.responseMimeType === "application/json" ? {
        responseMimeType: "application/json"
      } : undefined
    };

    if (options?.systemInstruction) {
      body.systemInstruction = {
        parts: [{ text: options.systemInstruction }]
      };
    }

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Gemini generate failed: ${await res.text()}`);
    }

    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  public async chat(messages: AIChatMessage[], options?: AIGenerateOptions): Promise<string> {
    if (!this.apiKey) throw new Error("GEMINI_API_KEY is not configured");

    const model = options?.model || this.defaultModel;
    const url = `${this.baseUrl}/models/${model}:generateContent?key=${this.apiKey}`;
    const contents = messages.map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }]
    }));

    const body: any = { contents };

    if (options?.systemInstruction) {
      body.systemInstruction = {
        parts: [{ text: options.systemInstruction }]
      };
    }

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Gemini chat failed: ${await res.text()}`);
    }

    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  public async stream(prompt: string, onToken: (token: string) => void, options?: AIGenerateOptions): Promise<string> {
    if (!this.apiKey) throw new Error("GEMINI_API_KEY is not configured");

    const model = options?.model || this.defaultModel;
    const url = `${this.baseUrl}/models/${model}:streamGenerateContent?key=${this.apiKey}`;
    const body: any = {
      contents: [{ parts: [{ text: prompt }] }]
    };

    if (options?.systemInstruction) {
      body.systemInstruction = {
        parts: [{ text: options.systemInstruction }]
      };
    }

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Gemini stream failed: ${await res.text()}`);
    }

    const reader = res.body?.getReader();
    if (!reader) {
      const text = await this.generate(prompt, options);
      onToken(text);
      return text;
    }

    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let fullText = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        
        let totalText = "";
        const matches = buffer.matchAll(/"text"\s*:\s*"((?:[^"\\]|\\.)*)"/g);
        for (const match of matches) {
          try {
            const decoded = JSON.parse(`"${match[1]}"`);
            totalText += decoded;
          } catch (_) {}
        }

        if (totalText.length > fullText.length) {
          const incrementalText = totalText.substring(fullText.length);
          fullText = totalText;
          onToken(incrementalText);
        }
      }
    } catch (e) {
      console.warn("[GeminiProvider] Stream decoding error: ", e);
    }

    return fullText;
  }

  public async embeddings(text: string): Promise<number[]> {
    if (!this.apiKey) throw new Error("GEMINI_API_KEY is not configured");

    const url = `${this.baseUrl}/models/gemini-embedding-001:embedContent?key=${this.apiKey}`;
    const body = {
      content: { parts: [{ text }] },
      outputDimensionality: 768,
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Gemini embeddings failed: ${await res.text()}`);
    }

    const data = await res.json();
    return data.embedding?.values || [];
  }

  public async vision(imageBuffer: Buffer, prompt: string, options?: AIVisionOptions): Promise<string> {
    if (!this.apiKey) throw new Error("GEMINI_API_KEY is not configured");

    const model = options?.model || "gemini-1.5-flash";
    const mimeType = options?.mimeType || "image/png";
    const url = `${this.baseUrl}/models/${model}:generateContent?key=${this.apiKey}`;

    const body = {
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: imageBuffer.toString("base64"),
              },
            },
          ],
        },
      ],
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Gemini vision failed: ${await res.text()}`);
    }

    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }
}
export default GeminiProvider;
