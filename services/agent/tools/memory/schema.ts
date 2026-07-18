import { z } from "zod";

export const MemoryInputSchema = z.object({
  query: z.string().min(1, "query is required"),
  limit: z.number().int().positive().default(5),
});

export interface MemoryInput extends z.infer<typeof MemoryInputSchema> {}

export interface MemorySearchResult {
  content: string;
  similarity: number;
  sourceType: string;
}

export interface MemoryOutput {
  retrievedMemories: MemorySearchResult[];
  relatedMeetings: string[];
  semanticMatches: number;
}
