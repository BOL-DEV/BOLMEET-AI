import { Buffer } from "buffer";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { StorageProviderRegistry } from "./provider-registry";
import { StorageUploadResult, StorageGatewayOptions } from "./types";

export class StorageGateway {
  private static instance: StorageGateway;
  private registry: StorageProviderRegistry;

  private constructor() {
    this.registry = StorageProviderRegistry.getInstance();
  }

  public static getInstance(): StorageGateway {
    if (!StorageGateway.instance) {
      StorageGateway.instance = new StorageGateway();
    }
    return StorageGateway.instance;
  }

  /**
   * Generates a standard, collision-safe organization-centric storage object key.
   */
  public static generateKey(
    organizationId: string,
    meetingId: string | null | undefined,
    category: "recordings" | "screenshots" | "attachments" | "exports",
    fileName: string
  ): string {
    const extIndex = fileName.lastIndexOf(".");
    const ext = extIndex !== -1 ? fileName.substring(extIndex) : "";
    const base = extIndex !== -1 ? fileName.substring(0, extIndex) : fileName;
    
    // Sanitize base name to allow only alphanumeric characters, underscores, and dashes
    const cleanBase = base.replace(/[^a-zA-Z0-9_-]/g, "");
    
    // Generate a secure, unique suffix to guarantee no collision or overwrites
    const uniqueId = randomUUID();
    const collisionSafeName = `${cleanBase}-${uniqueId}${ext}`;
    
    const meetingPart = meetingId ? `/meetings/${meetingId}` : "";
    return `organizations/${organizationId}${meetingPart}/${category}/${collisionSafeName}`;
  }

  /**
   * Validates file upload parameters before sending it to the cloud provider.
   */
  public static validateUpload(
    fileName: string,
    data: Buffer,
    category?: "recordings" | "screenshots" | "attachments" | "exports"
  ): void {
    if (!data || data.length === 0) {
      throw new Error("Upload validation failed: File buffer cannot be empty.");
    }

    if (!fileName || fileName.trim() === "" || fileName.includes("..") || fileName.includes("/") || fileName.includes("\\")) {
      throw new Error("Upload validation failed: Invalid filename.");
    }

    // Category-specific max file size limits
    const maxSizes = {
      recordings: 500 * 1024 * 1024, // 500 MB
      screenshots: 10 * 1024 * 1024,  // 10 MB
      attachments: 100 * 1024 * 1024, // 100 MB
      exports: 10 * 1024 * 1024,      // 10 MB
    };

    if (category) {
      const maxSize = maxSizes[category];
      if (data.length > maxSize) {
        throw new Error(`Upload validation failed: File size exceeds the maximum limit for ${category} (${maxSize / (1024 * 1024)}MB).`);
      }
    }

    // Supported extension check to reject executable or high-risk file uploads
    const extIndex = fileName.lastIndexOf(".");
    if (extIndex === -1) {
      throw new Error("Upload validation failed: Filename must have a valid extension.");
    }
    const ext = fileName.substring(extIndex).toLowerCase();
    const disallowedExtensions = [".exe", ".bat", ".sh", ".cmd", ".com", ".scr", ".js", ".vbs"];
    if (disallowedExtensions.includes(ext)) {
      throw new Error(`Upload validation failed: File extension ${ext} is blocked for security reasons.`);
    }
  }

  /**
   * Normalizes exceptions and logs storage operations.
   */
  private normalizeError(operation: string, error: any): Error {
    console.error(`[StorageGateway] Error during operation '${operation}':`, error);
    const msg = error.message || "Unknown storage provider error";
    return new Error(`Storage operation '${operation}' failed: ${msg}`);
  }

  /**
   * Uploads data buffer to the configured storage provider.
   */
  public async upload(
    bucket: string,
    path: string,
    data: Buffer,
    contentType?: string,
    options?: StorageGatewayOptions
  ): Promise<StorageUploadResult> {
    console.log(`[StorageGateway] Uploading ${data.length} bytes to bucket: ${bucket}, path: ${path}`);
    try {
      const provider = options?.provider 
        ? this.registry.getProvider(options.provider)
        : this.registry.getDefaultProvider();

      const res = await provider.upload(bucket, path, data, contentType);
      
      return {
        path: res.path,
        publicUrl: res.publicUrl,
      };
    } catch (err: any) {
      throw this.normalizeError("upload", err);
    }
  }

  /**
   * Downloads data from the configured storage provider.
   */
  public async download(
    bucket: string,
    path: string,
    options?: StorageGatewayOptions
  ): Promise<Buffer> {
    console.log(`[StorageGateway] Downloading file from bucket: ${bucket}, path: ${path}`);
    try {
      const provider = options?.provider
        ? this.registry.getProvider(options.provider)
        : this.registry.getDefaultProvider();

      return await provider.download(bucket, path);
    } catch (err: any) {
      throw this.normalizeError("download", err);
    }
  }

  /**
   * Deletes a file from the configured storage provider.
   */
  public async delete(
    bucket: string,
    path: string,
    options?: StorageGatewayOptions
  ): Promise<void> {
    console.log(`[StorageGateway] Deleting file from bucket: ${bucket}, path: ${path}`);
    try {
      const provider = options?.provider
        ? this.registry.getProvider(options.provider)
        : this.registry.getDefaultProvider();

      await provider.delete(bucket, path);
    } catch (err: any) {
      throw this.normalizeError("delete", err);
    }
  }

  /**
   * Checks if a file exists on the configured storage provider.
   */
  public async exists(
    bucket: string,
    path: string,
    options?: StorageGatewayOptions
  ): Promise<boolean> {
    try {
      const provider = options?.provider
        ? this.registry.getProvider(options.provider)
        : this.registry.getDefaultProvider();

      return await provider.exists(bucket, path);
    } catch (err: any) {
      throw this.normalizeError("exists", err);
    }
  }

  /**
   * Resolves the public URL for a file.
   */
  public getPublicUrl(
    bucket: string,
    path: string,
    options?: StorageGatewayOptions
  ): string {
    try {
      const provider = options?.provider
        ? this.registry.getProvider(options.provider)
        : this.registry.getDefaultProvider();

      return provider.getPublicUrl(bucket, path);
    } catch (err: any) {
      throw this.normalizeError("getPublicUrl", err);
    }
  }

  /**
   * Generates a signed URL if supported by the provider.
   */
  public async getSignedUrl(
    bucket: string,
    path: string,
    expiresInSeconds?: number,
    options?: StorageGatewayOptions
  ): Promise<string> {
    console.log(`[StorageGateway] Generating signed URL for path: ${path} expiring in ${expiresInSeconds || 3600}s`);
    try {
      const provider = options?.provider
        ? this.registry.getProvider(options.provider)
        : this.registry.getDefaultProvider();

      if (!provider.getSignedUrl) {
        throw new Error(`Active storage provider does not support signed URLs.`);
      }

      return await provider.getSignedUrl(bucket, path, expiresInSeconds);
    } catch (err: any) {
      throw this.normalizeError("getSignedUrl", err);
    }
  }

  /**
   * Performs an atomic cleanup deleting both the physical cloud object and PostgreSQL metadata.
   * Handles partial failures (such as missing B2 object) gracefully to avoid deadlocks.
   */
  public async deleteAsset(id: string): Promise<void> {
    console.log(`[StorageGateway] Deleting asset with ID: ${id}`);
    const storageObject = await prisma.storageObject.findUnique({ where: { id } });
    if (!storageObject) {
      console.warn(`[StorageGateway] Deletion target database record not found: ${id}`);
      return;
    }

    // 1. Delete physical object from the provider
    try {
      await this.delete(storageObject.bucket, storageObject.objectKey);
      console.log(`[StorageGateway] Successfully deleted storage file: ${storageObject.objectKey}`);
    } catch (err: any) {
      console.warn(`[StorageGateway] Failed to delete file ${storageObject.objectKey} from provider:`, err);
      // If object is already gone (404 / NotFound), proceed to clean metadata. Otherwise throw so they can retry.
      const isNotFound = err.name === "NotFound" || err.$metadata?.httpStatusCode === 404 || err.message?.includes("NotFound") || err.message?.includes("404");
      if (!isNotFound) {
        throw this.normalizeError("deleteAsset (provider cleanup)", err);
      }
    }

    // 2. Delete database metadata record
    try {
      await prisma.storageObject.delete({ where: { id } });
      console.log(`[StorageGateway] Successfully deleted database metadata for ID: ${id}`);
    } catch (dbErr: any) {
      throw this.normalizeError("deleteAsset (database metadata)", dbErr);
    }
  }
}

export default StorageGateway;
