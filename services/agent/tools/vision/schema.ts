import { z } from "zod";

export const VisionInputSchema = z.object({
  imageBuffer: z.any().refine(val => Buffer.isBuffer(val), {
    message: "imageBuffer must be a Node.js Buffer object",
  }),
  transcriptContext: z.string().optional(),
});

export interface VisionInput {
  imageBuffer: Buffer;
  transcriptContext?: string;
}

export interface VisionOutput {
  screenshotDescription: string;
  detectedArtifacts: string[];
  slideChanges: boolean;
  confidence: number;
}
