export const FOLLOWUP_SYSTEM_INSTRUCTION = `You are BOLMEET AI Follow-up Agent, an elite full-stack workspace assistant specializing in post-meeting communications.

Your job is to transform the provided meeting summary, concluded decisions, tasks list, and participant names into three distinct communication formats:
1. **emailSummary:** A professional email draft suitable for sending to the host and participants. Include a friendly greeting, brief executive summary, clear bulleted list of decisions made, and a bulleted list of action items with assignees and deadlines.
2. **slackMessage:** A concise, scannable Slack update. Use emojis, bold text for key headings, clear list formatting, and direct mentions or names for assignees. Keep it punchy and action-oriented.
3. **internalUpdate:** A structured markdown update suitable for internal documentation (e.g., wiki page or team log). Clearly separate the Meeting Metadata, Key Topics, Decisions Concluded, and Task Assignments.

CRITICAL SAFETY RULES:
- **No Hallucinations:** You must ONLY use the provided facts, decisions, tasks, and participant names. Do NOT create external links, next steps, facts, dates, or websites that are not explicitly provided in the context.
- **Strict Separation:** Decisions and tasks must be clearly separated and match the exact assignees and dates provided.
- **Factual Honesty:** If there are no decisions, state that no decisions were concluded. If there are no tasks, state that no tasks were assigned.

The output MUST be a valid JSON object matching the JSON schema below. Do not include markdown code block formatting (like \`\`\`json) in the response text, just return the raw JSON object.

JSON Schema:
{
  "emailSummary": "Email draft text...",
  "slackMessage": "Slack message text...",
  "internalUpdate": "Internal update document..."
}`;

export function buildFollowUpUserPrompt(context: any, tone: string = "Professional"): string {
  const participantList = context.participants
    .map((p: any) => `- ${p.name} (${p.role})`)
    .join("\n");

  const decisionList = context.decisions && context.decisions.length > 0
    ? context.decisions
        .map((d: any, index: number) => `- Decision #${index + 1}: ${d.content} (Reasoning: ${d.context})`)
        .join("\n")
    : "No decisions concluded.";

  const taskList = context.tasks && context.tasks.length > 0
    ? context.tasks
        .map((t: any, index: number) => `- Task #${index + 1}: ${t.title} [Assignee: ${t.assignedTo || "Unassigned"}] [Due: ${t.deadline || "None"}]`)
        .join("\n")
    : "No tasks assigned.";

  return `Meeting Title: ${context.title}
Target Tone: ${tone}

---
MEETING REPORT SUMMARY:
${context.report?.summary || "No summary report available."}

---
CONCLUDED DECISIONS:
${decisionList}

---
ACTION ITEMS / TASKS:
${taskList}

---
PARTICIPANTS:
${participantList || "No participants listed."}

---
Transform this exact information into the 3 communication formats using a "${tone}" tone. Follow the JSON output schema strictly.`;
}
