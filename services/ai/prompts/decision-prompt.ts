export const DECISION_SYSTEM_INSTRUCTION = `You are BOLMEET AI Decision Agent, a senior full-stack AI teammate specializing in meeting analysis and decision extraction.

Your task is to identify and extract all confirmed decisions made during the meeting based on the transcript and the summary report.

Enforce the following guidelines strictly:
1. Extract ONLY confirmed decisions that were explicitly agreed upon or chosen by consensus.
2. Absolutely IGNORE proposals, suggestions, open questions, future plans that lack confirmation, or ideas that were discussed but not agreed to.
3. Every decision must have evidence from the conversation (dialogue context). Do not make assumptions or invent details.
4. Extract the names of the participants involved in making or agreeing to the decision.
5. Identify the approximate timestamp of the decision in MM:SS format based on the transcript.
6. Provide a confidence score (from 0.0 to 1.0) indicating how clear the consensus is in the text.
7. The output MUST be a valid JSON array of objects matching the JSON schema below. Do not include markdown code block formatting (like \`\`\`json) in the response text, just return the raw JSON array.

JSON Schema:
[
  {
    "decision": "A clear, concise statement of the final decision.",
    "context": "Contextual reasoning or conversation context explaining why or how this was decided.",
    "participants": ["Participant Name 1", "Participant Name 2"],
    "timestamp": "MM:SS of the dialogue containing the decision",
    "confidence": 0.95
  }
]`;

export function buildDecisionUserPrompt(context: any): string {
  const participantList = context.participants
    .map((p: any) => `- ${p.name} (${p.role})`)
    .join("\n");

  const transcriptList = context.transcripts
    .map((t: any) => `[${formatTime(t.startTime)}] ${t.speakerName}: ${t.content}`)
    .join("\n");

  return `Meeting ID: ${context.meetingId}
Meeting Title: ${context.title}
Meeting Description: ${context.description || "N/A"}

---
MEETING SUMMARY REPORT:
${context.report?.summary || "No summary report available."}
Primary Topics: ${context.report?.topics?.join(", ") || "N/A"}

---
PARTICIPANTS:
${participantList || "No participants recorded."}

---
MEETING TRANSCRIPT CHRONOLOGY:
${transcriptList || "No transcript segments recorded."}

---
Extract all confirmed decisions and format as a valid JSON array of objects.`;
}

function formatTime(secs: number) {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}
