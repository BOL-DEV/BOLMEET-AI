import { Buffer } from "buffer";
import { StorageGateway } from "../storage/gateway/storage-gateway";

export interface UploadResult {
  path: string;
  publicUrl: string;
}

/**
 * Uploads a meeting screenshot or file buffer to the Storage Gateway.
 * @param bucket Storage bucket name (e.g. "screenshots")
 * @param path Destination path inside bucket (e.g. "meeting-id/120938.png")
 * @param fileBuffer File contents buffer
 */
export async function uploadToStorage(
  bucket: string,
  path: string,
  fileBuffer: Buffer,
  contentType = "image/png"
): Promise<UploadResult> {
  console.log(`[Storage Wrapper] Uploading asset to bucket: ${bucket}, path: ${path}`);
  return await StorageGateway.getInstance().upload(bucket, path, fileBuffer, contentType);
}

/**
 * Deletes an asset from a Storage Gateway bucket.
 */
export async function deleteFromStorage(bucket: string, path: string): Promise<void> {
  console.log(`[Storage Wrapper] Deleting asset from bucket: ${bucket}, path: ${path}`);
  await StorageGateway.getInstance().delete(bucket, path);
}
