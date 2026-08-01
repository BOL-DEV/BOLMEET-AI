export interface GatewayGenerateOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  responseMimeType?: string;
  systemInstruction?: string;
}

export interface GatewayChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GatewayVisionOptions {
  model?: string;
  mimeType?: string;
}

export interface GatewayGenerateResponse {
  text: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

export interface GatewayEmbedResponse {
  embedding: number[];
}

export interface GatewayVisionResponse {
  text: string;
}
