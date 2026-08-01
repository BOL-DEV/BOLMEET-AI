import { AIProvider } from "../providers/types";
import { QwenProvider } from "../providers/qwen/client";
import { GeminiProvider } from "../providers/gemini/client";

export class ProviderRegistry {
  private static instance: ProviderRegistry;
  private providers: Map<string, AIProvider> = new Map();
  private defaultProviderName: string;
  private fallbackProviderName: string;

  private constructor() {
    this.defaultProviderName = (process.env.DEFAULT_AI_PROVIDER || "qwen").toLowerCase().trim();
    this.fallbackProviderName = (process.env.FALLBACK_AI_PROVIDER || "gemini").toLowerCase().trim();

    // Pre-register available AI providers
    this.providers.set("qwen", new QwenProvider());
    this.providers.set("gemini", new GeminiProvider());

    console.log(`[ProviderRegistry] Initialized. Default: ${this.defaultProviderName}, Fallback: ${this.fallbackProviderName}`);
  }

  public static getInstance(): ProviderRegistry {
    if (!ProviderRegistry.instance) {
      ProviderRegistry.instance = new ProviderRegistry();
    }
    return ProviderRegistry.instance;
  }

  public getProvider(name: string): AIProvider {
    const provider = this.providers.get(name.toLowerCase().trim());
    if (!provider) {
      throw new Error(`AI Provider "${name}" is not registered in the system.`);
    }
    return provider;
  }

  public getDefaultProvider(): AIProvider {
    return this.getProvider(this.defaultProviderName);
  }

  public getFallbackProvider(): AIProvider {
    return this.getProvider(this.fallbackProviderName);
  }

  public getProviderNames(): string[] {
    return Array.from(this.providers.keys());
  }
}
export default ProviderRegistry;
