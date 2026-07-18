export interface AIGenerateOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  responseMimeType?: string;
  stream?: boolean;
}

export interface AIChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AIProvider {
  generate(prompt: string, options?: AIGenerateOptions): Promise<string>;
  stream(prompt: string, onToken: (token: string) => void, options?: AIGenerateOptions): Promise<string>;
  chat(messages: AIChatMessage[], options?: AIGenerateOptions): Promise<string>;
  embeddings(text: string): Promise<number[]>;
}
