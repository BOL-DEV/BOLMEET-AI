import { Buffer } from "buffer";

export interface UploadScreenshotResult {
  imageUrl: string;
  imagePath: string;
}

async function ensureBucketExists(supabaseUrl: string, serviceKey: string, bucketName: string) {
  const url = `${supabaseUrl}/storage/v1/bucket`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        ApiKey: serviceKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: bucketName,
        name: bucketName,
        public: true,
      }),
    });
    if (response.ok) {
      console.log(`[Supabase Storage] Created bucket "${bucketName}" successfully.`);
    }
  } catch (err) {
    console.error(`[Supabase Storage] Failed to verify/create bucket "${bucketName}":`, err);
  }
}

/**
 * Uploads a screenshot to Supabase Storage screenshots bucket under the meetingId folder
 * and returns the public URL.
 */
export async function uploadScreenshot(
  meetingId: string,
  fileName: string,
  imageBuffer: Buffer
): Promise<UploadScreenshotResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error("Supabase credentials are not configured in environment variables");
  }

  const bucket = "screenshots";
  await ensureBucketExists(supabaseUrl, serviceKey, bucket);

  const imagePath = `${meetingId}/${fileName}`;
  const uploadUrl = `${supabaseUrl}/storage/v1/object/${bucket}/${imagePath}`;

  console.log(`[Supabase Storage] Uploading screen share frame to path: ${imagePath}`);

  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      ApiKey: serviceKey,
      "Content-Type": "image/jpeg",
      "x-upsert": "true",
    },
    body: new Uint8Array(imageBuffer),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Supabase Storage upload failed: ${errText}`);
  }

  // Retrieve the public URL for read access
  const imageUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${imagePath}`;
  console.log(`[Supabase Storage] Upload success. Public URL: ${imageUrl}`);

  return {
    imageUrl,
    imagePath,
  };
}
