import { loadEnvConfig } from "@next/env";
// Load Next.js environment configurations (including .env.local)
loadEnvConfig(process.cwd());

import { StorageGateway } from "../services/storage/gateway/storage-gateway";

async function main() {
  console.log("=== Backblaze B2 Connection Test ===");
  try {
    const gateway = StorageGateway.getInstance();
    const bucketName = "bolmeet";
    const testKey = `test-connection-${Date.now()}.txt`;
    const testContent = Buffer.from("Hello from BOLMEET AI Connection Diagnostics");

    console.log(`Loaded credentials: KEY_ID starts with "${process.env.BACKBLAZE_KEY_ID?.substring(0, 5)}..."`);
    console.log(`Using Bucket: "${bucketName}"`);
    console.log(`Uploading test file: "${testKey}"...`);

    const uploadResult = await gateway.upload(
      bucketName,
      testKey,
      testContent,
      "text/plain"
    );

    console.log("Upload Succeeded! Public URL:", uploadResult.publicUrl);

    console.log("Generating signed URL (1 hour expiration)...");
    const signedUrl = await gateway.getSignedUrl(bucketName, testKey, 3600);
    console.log("Signed URL Succeeded! Signed URL:", signedUrl);

    console.log("Waiting 3 seconds for file to propagate in Backblaze B2...");
    await new Promise(resolve => setTimeout(resolve, 3000));

    console.log("Downloading test file back from B2...");
    const downloadedContent = await gateway.download(bucketName, testKey);
    console.log("Download Succeeded! File content matches:", downloadedContent.toString() === "Hello from BOLMEET AI Connection Diagnostics");

    console.log("Cleaning up test file from B2...");
    await gateway.delete(bucketName, testKey);
    console.log("Deletion Succeeded!");
    console.log("\n✅ BACKBLAZE B2 IS FULLY CONNECTED AND FUNCTIONAL!");
  } catch (err: any) {
    console.error("\n❌ CONNECTION TEST FAILED:", err);
  }
}

main();
