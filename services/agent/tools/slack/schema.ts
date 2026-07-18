import { z } from "zod";

export const SlackInputSchema = z.object({
  meetingId: z.string().uuid("meetingId must be a valid UUID"),
});

export interface SlackInput extends z.infer<typeof SlackInputSchema> {}

export interface SlackOutput {
  success: boolean;
  channel: string;
  isMock: boolean;
  taskCount: number;
}
