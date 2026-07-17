/**
 * Screenshot Capture Configurations.
 * Defines interval values, constraints, and pixel compression ratios for visual ingestion.
 */

export const SCREENSHOT_CAPTURE_INTERVAL_MS = 45000; // 45 seconds

/**
 * Capture HTML5 Video element frames onto a Canvas context and compress to JPEG format.
 * Constrains layout to a maximum width of 1280px to optimize Supabase Storage and Gemini Vision per-token payload.
 */
export function captureVideoFrameToBlob(
  videoElement: HTMLVideoElement,
  quality = 0.8
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      const width = videoElement.videoWidth;
      const height = videoElement.videoHeight;
      
      if (width === 0 || height === 0) {
        return resolve(null);
      }

      const maxLimit = 1280;
      let targetWidth = width;
      let targetHeight = height;

      if (width > maxLimit) {
        targetWidth = maxLimit;
        targetHeight = Math.round((height * maxLimit) / width);
      }

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return resolve(null);
      }

      // Draw the video frame
      ctx.drawImage(videoElement, 0, 0, targetWidth, targetHeight);

      // Export as compressed image blob
      canvas.toBlob(
        (blob) => {
          resolve(blob);
        },
        "image/jpeg",
        quality
      );
    } catch (err) {
      console.error("[Screenshot Capture] Draw operation failed:", err);
      resolve(null);
    }
  });
}
