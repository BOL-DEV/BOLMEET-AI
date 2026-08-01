import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Buffer } from "buffer";
import { IStorageProvider } from "../provider.interface";

export class BackblazeProvider implements IStorageProvider {
  private client: S3Client;
  private bucketName: string;
  private region: string;
  private endpoint: string;

  constructor() {
    this.region = process.env.BACKBLAZE_REGION || "us-east-005";
    this.bucketName = process.env.BACKBLAZE_BUCKET_NAME || "";
    
    let rawEndpoint = process.env.BACKBLAZE_ENDPOINT || `https://s3.${this.region}.backblazeb2.com`;
    if (rawEndpoint && !rawEndpoint.startsWith("http://") && !rawEndpoint.startsWith("https://")) {
      rawEndpoint = `https://${rawEndpoint}`;
    }
    this.endpoint = rawEndpoint;

    this.client = new S3Client({
      endpoint: this.endpoint,
      region: this.region,
      credentials: {
        accessKeyId: process.env.BACKBLAZE_KEY_ID || "",
        secretAccessKey: process.env.BACKBLAZE_APPLICATION_KEY || "",
      },
      forcePathStyle: true,
    });
  }

  public async upload(
    bucket: string,
    path: string,
    data: Buffer,
    contentType?: string
  ): Promise<{ path: string; publicUrl: string }> {
    const targetBucket = bucket || this.bucketName;
    const command = new PutObjectCommand({
      Bucket: targetBucket,
      Key: path,
      Body: data,
      ContentType: contentType || "application/octet-stream",
    });

    await this.client.send(command);

    const publicUrl = this.getPublicUrl(targetBucket, path);

    return {
      path,
      publicUrl,
    };
  }

  public async download(bucket: string, path: string): Promise<Buffer> {
    const targetBucket = bucket || this.bucketName;
    const command = new GetObjectCommand({
      Bucket: targetBucket,
      Key: path,
    });

    const response = await this.client.send(command);
    if (!response.Body) {
      throw new Error(`Empty body returned for file: ${path}`);
    }

    const chunks: any[] = [];
    const stream = response.Body as any;
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  public async delete(bucket: string, path: string): Promise<void> {
    const targetBucket = bucket || this.bucketName;
    const command = new DeleteObjectCommand({
      Bucket: targetBucket,
      Key: path,
    });

    await this.client.send(command);
  }

  public async exists(bucket: string, path: string): Promise<boolean> {
    const targetBucket = bucket || this.bucketName;
    const command = new HeadObjectCommand({
      Bucket: targetBucket,
      Key: path,
    });

    try {
      await this.client.send(command);
      return true;
    } catch (err: any) {
      if (err.name === "NotFound" || err.$metadata?.httpStatusCode === 404) {
        return false;
      }
      throw err;
    }
  }

  public getPublicUrl(bucket: string, path: string): string {
    const targetBucket = bucket || this.bucketName;
    const cleanEndpoint = this.endpoint.replace(/\/$/, "");
    return `${cleanEndpoint}/${targetBucket}/${path}`;
  }

  public async getSignedUrl(bucket: string, path: string, expiresInSeconds = 3600): Promise<string> {
    const targetBucket = bucket || this.bucketName;
    const command = new GetObjectCommand({
      Bucket: targetBucket,
      Key: path,
    });

    return await getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
  }
}
