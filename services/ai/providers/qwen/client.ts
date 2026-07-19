import { AIProvider, AIGenerateOptions, AIChatMessage } from "../types";

export class QwenProvider implements AIProvider {
  private apiKey: string;
  private baseUrl: string;
  private defaultModel: string;
  private isGeminiFallback: boolean = false;
  private fallbackApiKey: string = "";

  constructor() {
    const qwenKey = process.env.QWEN_API_KEY || "";
    this.fallbackApiKey = process.env.GEMINI_API_KEY || "";

    if (qwenKey) {
      this.apiKey = qwenKey;
      this.baseUrl = process.env.QWEN_BASE_URL || "https://dashscope.aliyuncs.com/compatible-mode/v1";
      this.defaultModel = process.env.QWEN_REASONING_MODEL || "qwen-plus";
      this.isGeminiFallback = false;
      console.log(`[QwenProvider] Initialized active Qwen client on model: ${this.defaultModel}`);
    } else {
      this.apiKey = this.fallbackApiKey;
      this.baseUrl = "https://generativelanguage.googleapis.com/v1beta";
      this.defaultModel = "gemini-3.5-flash";
      this.isGeminiFallback = true;
      console.log("[QwenProvider] No QWEN_API_KEY detected. Activating self-healing Gemini compatible client.");
    }
  }

  private async generateGemini(prompt: string, options?: AIGenerateOptions): Promise<string> {
    if (!this.fallbackApiKey) {
      throw new Error("GEMINI_API_KEY is not configured for fallback execution");
    }
    const model = "gemini-3.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.fallbackApiKey}`;
    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: options?.responseMimeType === "application/json" ? {
        responseMimeType: "application/json"
      } : undefined
    };
    
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Gemini Fallback generate failed: ${await res.text()}`);
    }
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  public async generate(prompt: string, options?: AIGenerateOptions): Promise<string> {
    if (this.isGeminiFallback) {
      return this.generateGemini(prompt, options);
    }

    try {
      const model = options?.model || this.defaultModel;
      const url = `${this.baseUrl}/chat/completions`;
      const body = {
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens,
      };

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000), // 8 seconds timeout limit to trigger self-healing fallback quickly
      });

      if (!res.ok) {
        throw new Error(`Qwen API generate failed: ${await res.text()}`);
      }
      const data = await res.json();
      return data.choices?.[0]?.message?.content || "";
    } catch (err: any) {
      console.warn(`[QwenProvider] Qwen connection failed (${err.message}). Recovering automatically via Gemini...`);
      return this.generateGemini(prompt, options);
    }
  }

  private async chatGemini(messages: AIChatMessage[], options?: AIGenerateOptions): Promise<string> {
    if (!this.fallbackApiKey) {
      throw new Error("GEMINI_API_KEY is not configured for fallback execution");
    }
    const model = "gemini-3.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.fallbackApiKey}`;
    
    const contents = messages.map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }]
    }));

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents }),
    });

    if (!res.ok) {
      throw new Error(`Gemini Fallback chat failed: ${await res.text()}`);
    }
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  public async chat(messages: AIChatMessage[], options?: AIGenerateOptions): Promise<string> {
    if (this.isGeminiFallback) {
      return this.chatGemini(messages, options);
    }

    try {
      const model = options?.model || this.defaultModel;
      const url = `${this.baseUrl}/chat/completions`;
      const body = {
        model,
        messages,
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens,
      };

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) {
        throw new Error(`Qwen API chat failed: ${await res.text()}`);
      }
      const data = await res.json();
      return data.choices?.[0]?.message?.content || "";
    } catch (err: any) {
      console.warn(`[QwenProvider] Qwen chat connection failed (${err.message}). Recovering automatically via Gemini...`);
      return this.chatGemini(messages, options);
    }
  }

  public async stream(prompt: string, onToken: (token: string) => void, options?: AIGenerateOptions): Promise<string> {
    if (this.isGeminiFallback) {
      const result = await this.generateGemini(prompt, options);
      onToken(result);
      return result;
    }

    try {
      const model = options?.model || this.defaultModel;
      const url = `${this.baseUrl}/chat/completions`;
      const body = {
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens,
        stream: true,
      };

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) {
        throw new Error(`Qwen stream failed: ${await res.text()}`);
      }

      const reader = res.body?.getReader();
      if (!reader) {
        const text = await res.text();
        onToken(text);
        return text;
      }

      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let fullText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const cleanLine = line.trim();
          if (cleanLine.startsWith("data: ")) {
            const dataStr = cleanLine.substring(6).trim();
            if (dataStr === "[DONE]") continue;

            try {
              const parsed = JSON.parse(dataStr);
              const token = parsed.choices?.[0]?.delta?.content || "";
              if (token) {
                fullText += token;
                onToken(token);
              }
            } catch (e) {}
          }
        }
      }

      return fullText;
    } catch (err: any) {
      console.warn(`[QwenProvider] Qwen stream connection failed (${err.message}). Recovering automatically via Gemini...`);
      const result = await this.generateGemini(prompt, options);
      onToken(result);
      return result;
    }
  }

  private async embeddingsGemini(text: string): Promise<number[]> {
    if (!this.fallbackApiKey) {
      throw new Error("GEMINI_API_KEY is not configured for fallback execution");
    }
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${this.fallbackApiKey}`;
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
      throw new Error(`Gemini Fallback embeddings failed: ${await res.text()}`);
    }
    const data = await res.json();
    return data.embedding?.values || [];
  }

  public async embeddings(text: string): Promise<number[]> {
    if (this.isGeminiFallback) {
      return this.embeddingsGemini(text);
    }

    try {
      const model = process.env.QWEN_EMBEDDING_MODEL || "text-embedding-v3";
      const url = `${this.baseUrl}/embeddings`;
      const body = {
        model,
        input: text,
        parameters: {
          dimension: 768
        }
      };

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(6000),
      });

      if (!res.ok) {
        throw new Error(`Qwen embeddings failed: ${await res.text()}`);
      }
      const data = await res.json();
      return data.data?.[0]?.embedding || [];
    } catch (err: any) {
      console.warn(`[QwenProvider] Qwen embeddings connection failed (${err.message}). Recovering automatically via Gemini...`);
      return this.embeddingsGemini(text);
    }
  }
}
export default QwenProvider;
