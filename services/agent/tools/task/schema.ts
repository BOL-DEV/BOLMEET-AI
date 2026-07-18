import { z } from "zod";

export const TaskInputSchema = z.object({
  meetingId: z.string().uuid("meetingId must be a valid UUID"),
});

export interface TaskInput extends z.infer<typeof TaskInputSchema> {}

export interface TaskItem {
  title: string;
  description: string;
  assignedTo: string | null;
  deadline: string | null;
  confidence: number;
}

export interface TaskOutput {
  extractedTasks: TaskItem[];
}
