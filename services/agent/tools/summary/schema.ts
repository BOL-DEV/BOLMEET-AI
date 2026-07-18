import { z } from "zod";

export const SummaryInputSchema = z.object({
  meetingId: z.string().uuid("meetingId must be a valid UUID"),
});

export interface SummaryInput extends z.infer<typeof SummaryInputSchema> {}

export interface SummaryOutput {
  summary: string;
  topics: string[];
  keyPoints: string[];
  visualInsights: string[];
  confidence: number;
}
