import { z } from "zod";

export const DecisionInputSchema = z.object({
  meetingId: z.string().uuid("meetingId must be a valid UUID"),
});

export interface DecisionInput extends z.infer<typeof DecisionInputSchema> {}

export interface DecisionItem {
  decision: string;
  context: string;
  participants: string[];
  timestamp: string;
  confidence: number;
}

export interface DecisionOutput {
  decisions: DecisionItem[];
}
