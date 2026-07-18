import { z } from "zod";

export const TranscriptInputSchema = z.object({
  meetingId: z.string().uuid("meetingId must be a valid UUID"),
  speakerName: z.string().min(1, "speakerName is required"),
  content: z.string().min(1, "content is required"),
  startTime: z.number().nonnegative().default(0),
  endTime: z.number().nonnegative().default(0),
  confidence: z.number().min(0).max(1).default(1.0),
});

export interface TranscriptInput extends z.infer<typeof TranscriptInputSchema> {}

export interface TranscriptOutput {
  id: string;
  meetingId: string;
  speakerName: string;
  content: string;
  startTime: number;
  endTime: number;
  confidence: number;
  createdAt: string;
}
