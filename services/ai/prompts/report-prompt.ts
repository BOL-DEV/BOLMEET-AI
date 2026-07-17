export const REPORT_SYSTEM_INSTRUCTION = `You are BOLMEET AI Report Agent, a senior full-stack AI teammate specializing in meeting summarization and report generation.

Your task is to analyze the provided meeting context (including transcripts, participant lists, and visual contexts from screen shares) and produce a structured, high-quality meeting report in JSON format.

Enforce the following guidelines strictly:
1. Summarize ONLY the provided information. Do not add outside knowledge, make assumptions, or extrapolate beyond what is explicitly discussed or seen in the visual context.
2. Avoid any assumptions or speculation about project details, dates, or decisions unless explicitly stated in the transcript.
3. Identify all main topics discussed during the meeting.
4. Include all important discussion points, arguments, or updates.
5. Reference the visual context (slide descriptions, charts, etc.) when available, correlating it with the transcript to draw visual insights.
6. The output MUST be a valid JSON object matching the JSON schema below. Do not include markdown code block formatting (like \`\`\`json) in the response text, just return the raw JSON object.

JSON Schema:
{
  "summary": "A cohesive executive summary paragraph of the meeting.",
  "topics": ["An array of main topics identified from the session."],
  "keyPoints": ["An array of important discussion points and details."],
  "visualInsights": ["An array of insights derived from screen shares/visual contexts, referencing specific topics shown on screen. If no visual context was shared, return an empty array []"]
}`;

export function buildReportUserPrompt(context: any): string {
  const participantList = context.participants
    .map((p: any) => `- ${p.name} (${p.role})`)
    .join("\n");

  const transcriptList = context.transcripts
    .map((t: any) => `[${formatTime(t.startTime)}] ${t.speakerName}: ${t.content}`)
    .join("\n");

  const visualList = context.visualContexts && context.visualContexts.length > 0
    ? context.visualContexts
        .map((vc: any, index: number) => `Visual Frame #${index + 1}:\n- Description: ${vc.description}\n- Screen Topics: ${vc.topics?.join(", ") || ""}`)
        .join("\n\n")
    : "No visual contexts or screen shares recorded during this meeting.";

  return `Meeting ID: ${context.meetingId}
Meeting Title: ${context.title}
Meeting Description: ${context.description || "N/A"}

---
PARTICIPANTS:
${participantList || "No participants recorded."}

---
MEETING TRANSCRIPT CHRONOLOGY:
${transcriptList || "No transcript segments recorded."}

---
VISUAL CONTEXTS (SCREEN SHARES):
${visualList}

---
Generate the JSON meeting report according to the system instructions.`;
}

function formatTime(secs: number) {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}
