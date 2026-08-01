export interface StorageUploadResult {
  path: string;
  publicUrl: string;
}

export interface StorageGatewayOptions {
  provider?: string;
}

export enum StorageCategory {
  RECORDING = "recording",
  SCREENSHOT = "screenshot",
  ATTACHMENT = "attachment",
  EXPORT = "export",
}
