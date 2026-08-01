import { ProviderRegistry } from "./provider-registry";
import {
  GatewayGenerateOptions,
  GatewayChatMessage,
  GatewayVisionOptions,
  GatewayGenerateResponse,
  GatewayEmbedResponse,
  GatewayVisionResponse,
} from "./types";
import { AIChatMessage, AIGenerateOptions, AIVisionOptions } from "../providers/types";

export class AIGateway {
  private static instance: AIGateway;
  private registry: ProviderRegistry;

  private constructor() {
    this.registry = ProviderRegistry.getInstance();
  }

  public static getInstance(): AIGateway {
    if (!AIGateway.instance) {
      AIGateway.instance = new AIGateway();
    }
    return AIGateway.instance;
  }

  /**
   * Helper to convert Gateway options to provider options.
   */
  private mapGenerateOptions(options?: GatewayGenerateOptions): AIGenerateOptions {
    return {
      model: options?.model,
      temperature: options?.temperature,
      maxTokens: options?.maxTokens,
      responseMimeType: options?.responseMimeType,
      systemInstruction: options?.systemInstruction,
    };
  }

  /**
   * Helper to normalize chat messages to provider structure.
   */
  private mapMessages(prompt: string | GatewayChatMessage[]): { messages: AIChatMessage[]; isChat: boolean } {
    if (typeof prompt === "string") {
      return {
        messages: [{ role: "user", content: prompt }],
        isChat: false,
      };
    }
    return {
      messages: prompt.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      isChat: true,
    };
  }

  /**
   * Exposes generate facade covering standard completion or multi-turn chat prompts.
   */
  public async generate(
    prompt: string | GatewayChatMessage[],
    options?: GatewayGenerateOptions
  ): Promise<GatewayGenerateResponse> {
    const { messages, isChat } = this.mapMessages(prompt);
    const providerOptions = this.mapGenerateOptions(options);

    try {
      const provider = this.registry.getDefaultProvider();
      let textResult = "";

      if (isChat) {
        textResult = await provider.chat(messages, providerOptions);
      } else {
        textResult = await provider.generate(messages[0].content, providerOptions);
      }

      return { text: textResult };
    } catch (err: any) {
      console.warn(`[AIGateway] Default provider generate failed (${err.message}). Triggering fallback routing...`);
      const fallbackProvider = this.registry.getFallbackProvider();
      let textResult = "";

      if (isChat) {
        textResult = await fallbackProvider.chat(messages, providerOptions);
      } else {
        textResult = await fallbackProvider.generate(messages[0].content, providerOptions);
      }

      return { text: textResult };
    }
  }

  /**
   * Exposes streaming completions.
   */
  public async stream(
    prompt: string | GatewayChatMessage[],
    onToken: (token: string) => void,
    options?: GatewayGenerateOptions
  ): Promise<GatewayGenerateResponse> {
    const { messages, isChat } = this.mapMessages(prompt);
    const providerOptions = this.mapGenerateOptions(options);

    let hasStarted = false;
    const wrappedOnToken = (token: string) => {
      hasStarted = true;
      onToken(token);
    };

    try {
      const provider = this.registry.getDefaultProvider();
      let textResult = "";

      if (isChat) {
        // Chat streaming can fallback to simple stream helper mapping last user message
        const finalPrompt = messages[messages.length - 1].content;
        textResult = await provider.stream(finalPrompt, wrappedOnToken, providerOptions);
      } else {
        textResult = await provider.stream(messages[0].content, wrappedOnToken, providerOptions);
      }

      return { text: textResult };
    } catch (err: any) {
      if (hasStarted) {
        console.error(`[AIGateway] Default provider stream failed mid-stream:`, err);
        throw err;
      }
      console.warn(`[AIGateway] Default provider stream failed before starting (${err.message}). Triggering fallback routing...`);
      const fallbackProvider = this.registry.getFallbackProvider();
      let textResult = "";

      if (isChat) {
        const finalPrompt = messages[messages.length - 1].content;
        textResult = await fallbackProvider.stream(finalPrompt, onToken, providerOptions);
      } else {
        textResult = await fallbackProvider.stream(messages[0].content, onToken, providerOptions);
      }

      return { text: textResult };
    }
  }

  /**
   * Exposes embeddings generation. Enforces the default provider to prevent mixing incompatible vector spaces.
   */
  public async embed(text: string): Promise<GatewayEmbedResponse> {
    const provider = this.registry.getDefaultProvider();
    const vector = await provider.embeddings(text);
    return { embedding: vector };
  }

  /**
   * Exposes vision screenshot parsing capability.
   */
  public async vision(imageBuffer: Buffer, prompt: string, options?: GatewayVisionOptions): Promise<GatewayVisionResponse> {
    const providerOptions: AIVisionOptions = {
      model: options?.model,
      mimeType: options?.mimeType,
    };

    try {
      const provider = this.registry.getDefaultProvider();
      const textResult = await provider.vision(imageBuffer, prompt, providerOptions);
      return { text: textResult };
    } catch (err: any) {
      console.warn(`[AIGateway] Default provider vision failed (${err.message}). Triggering fallback routing...`);
      const fallbackProvider = this.registry.getFallbackProvider();
      const textResult = await fallbackProvider.vision(imageBuffer, prompt, providerOptions);
      return { text: textResult };
    }
  }
}
export default AIGateway;
