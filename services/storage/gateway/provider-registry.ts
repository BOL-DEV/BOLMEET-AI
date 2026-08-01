import { IStorageProvider } from "../providers/provider.interface";
import { BackblazeProvider } from "../providers/backblaze/backblaze-provider";

export class StorageProviderRegistry {
  private static instance: StorageProviderRegistry;
  private providers: Map<string, IStorageProvider> = new Map();
  private defaultProviderName: string;

  private constructor() {
    this.defaultProviderName = (process.env.DEFAULT_STORAGE_PROVIDER || "backblaze").toLowerCase().trim();

    // Register active storage providers
    this.providers.set("backblaze", new BackblazeProvider());
  }

  public static getInstance(): StorageProviderRegistry {
    if (!StorageProviderRegistry.instance) {
      StorageProviderRegistry.instance = new StorageProviderRegistry();
    }
    return StorageProviderRegistry.instance;
  }

  public registerProvider(name: string, provider: IStorageProvider): void {
    this.providers.set(name.toLowerCase().trim(), provider);
  }

  public getProvider(name: string): IStorageProvider {
    const provider = this.providers.get(name.toLowerCase().trim());
    if (!provider) {
      throw new Error(`Storage Provider "${name}" is not registered in the system.`);
    }
    return provider;
  }

  public getDefaultProvider(): IStorageProvider {
    return this.getProvider(this.defaultProviderName);
  }

  public getProviderNames(): string[] {
    return Array.from(this.providers.keys());
  }
}
export default StorageProviderRegistry;
