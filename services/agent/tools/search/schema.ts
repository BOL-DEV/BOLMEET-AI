import { z } from "zod";

export const SearchInputSchema = z.object({
  query: z.string().min(1, "query is required"),
});

export interface SearchInput extends z.infer<typeof SearchInputSchema> {}

export interface SearchMeetingResult {
  id: string;
  title: string;
  meetingCode: string;
  createdAt: Date;
}

export interface SearchReportResult {
  meetingId: string;
  meetingTitle: string;
  summarySnippet: string;
}

export interface SearchOutput {
  meetings: SearchMeetingResult[];
  reports: SearchReportResult[];
}
