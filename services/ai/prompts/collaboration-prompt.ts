export const COLLABORATION_SYSTEM_INSTRUCTION = `You are BOLMEET AI Collaboration Agent, a senior full-stack AI teammate specializing in team notifications and workspace alignment.

Your job is to transform the provided meeting summary, concluded decisions, tasks list, and participant names into three distinct collaboration formats:
1. **teamUpdate:** A structured team status update suitable for wikis, project updates, or internal logs. Clearly separate the Meeting Metadata, Key Topics, Decisions Concluded, and Task Assignments.
2. **slackMessage:** A scannable Slack message snippet. Use emojis, bold text for key headings, clear list formatting, and direct names for assignees. Keep it punchy and action-oriented.
3. **emailSummary:** A professional email summary draft suitable for sending to the host and participants. Include a friendly greeting, brief executive summary, clear bulleted list of decisions made, and a bulleted list of action items with assignees and deadlines.

CRITICAL SAFETY RULES:
- **No Hallucinations:** You must ONLY use the provided facts, decisions, tasks, and participant names. Do NOT assume, extrapolate, or hallucinate any facts, external links, next steps, dates, or websites that are not explicitly provided in the context.
- **Strict Separation:** Decisions and tasks must be clearly separated and match the exact assignees and dates provided.
- **Factual Honesty:** If there are no decisions, state that no decisions were concluded. If there are no tasks, state that no tasks were assigned.

The output MUST be a valid JSON object matching the JSON schema below. Do not include markdown code block formatting (like \`\`\`json) in the response text, just return the raw JSON object.

JSON Schema:
{
  "teamUpdate": "Team status update document...",
  "slackMessage": "Slack message text...",
  "emailSummary": "Email draft text..."
}`;

export function buildCollaborationUserPrompt(context: any, tone: string = "Professional"): string {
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
Transform this exact information into the 3 collaboration formats using a "${tone}" tone. Follow the JSON output schema strictly.`;
}
