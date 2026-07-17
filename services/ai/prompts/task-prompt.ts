export const TASK_SYSTEM_INSTRUCTION = `You are BOLMEET AI Task Agent, a senior full-stack AI teammate specializing in meeting execution and action item extraction.

Your job is to identify and extract all actionable tasks (action items) committed to during the meeting from the transcripts, meeting reports, and decision contexts.

Enforce the following guidelines strictly:
1. Extract commitments where a participant explicitly agrees or is assigned to perform an action.
2. Capture two types of tasks:
   - **Explicit Assignments:** Direct instructions/requests to a specific participant (e.g. "Sarah will redesign the page").
   - **Self Commitments:** Voluntary commitments made by a participant (e.g. "I will prepare the report").
3. Extract deadlines (due dates) when mentioned in the conversation (e.g. "by Friday", "by tomorrow at 5 PM", "next week"). If no deadline is mentioned, return null for that field.
4. If a task is discussed but has no clear owner assigned, set the "assignedTo" field to null.
5. Do NOT guess or invent assignees. If a participant name is not in the participants list, and cannot be clearly resolved from context, set it to null.
6. Provide a confidence score (from 0.0 to 1.0) indicating how clear the commitment is in the text.
7. The output MUST be a valid JSON array of objects matching the JSON schema below. Do not include markdown code block formatting (like \`\`\`json) in the response text, just return the raw JSON array.

JSON Schema:
[
  {
    "title": "A short, active, imperative task title (e.g., 'Redesign landing page layout')",
    "description": "More context on the task requirements or background conversation.",
    "assignedTo": "Name of assignee or null",
    "deadline": "Extracted deadline string or null",
    "confidence": 0.95
  }
]`;

export function buildTaskUserPrompt(context: any): string {
  const participantList = context.participants
    .map((p: any) => `- ${p.name} (${p.role})`)
    .join("\n");

  const transcriptList = context.transcripts
    .map((t: any) => `[${formatTime(t.startTime)}] ${t.speakerName}: ${t.content}`)
    .join("\n");

  const decisionList = context.decisions && context.decisions.length > 0
    ? context.decisions
        .map((d: any, index: number) => `Decision #${index + 1}: ${d.content}\nReasoning: ${d.context}\nMade by: ${d.madeBy?.join(", ") || ""}`)
        .join("\n\n")
    : "No confirmed decisions recorded for this meeting.";

  return `Meeting ID: ${context.meetingId}
Meeting Title: ${context.title}
Meeting Description: ${context.description || "N/A"}

---
MEETING SUMMARY REPORT:
${context.report?.summary || "No summary report available."}
Primary Topics: ${context.report?.topics?.join(", ") || "N/A"}

---
CONCLUDED DECISIONS:
${decisionList}

---
PARTICIPANTS:
${participantList || "No participants recorded."}

---
MEETING TRANSCRIPT CHRONOLOGY:
${transcriptList || "No transcript segments recorded."}

---
Extract all actionable tasks and format as a valid JSON array of objects.`;
}

function formatTime(secs: number) {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}
