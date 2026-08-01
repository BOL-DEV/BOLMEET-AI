import { Buffer } from "buffer";

export interface IStorageProvider {
  upload(bucket: string, path: string, data: Buffer, contentType?: string): Promise<{ path: string; publicUrl: string }>;
  download(bucket: string, path: string): Promise<Buffer>;
  delete(bucket: string, path: string): Promise<void>;
  exists(bucket: string, path: string): Promise<boolean>;
  getPublicUrl(bucket: string, path: string): string;
  getSignedUrl?(bucket: string, path: string, expiresInSeconds?: number): Promise<string>;
}
