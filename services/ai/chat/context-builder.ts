import { SearchResult } from "../memory/retrieval";

interface HistoryMessage {
  role: string;
  content: string;
}

/**
 * Combines retrieved memories, metadata, and conversation history into a structured context prompt for Gemini.
 */
export function buildChatContextPrompt(
  query: string,
  memories: SearchResult[],
  history: HistoryMessage[]
): string {
  // 1. Format Retrieved Memories
  const formattedMemories = memories.length > 0
    ? memories
        .map((m, index) => {
          const sourceRef = m.metadata.sourceReference || "N/A";
          const meetingTitle = m.metadata.meetingTitle || "Unknown Meeting";
          const timestamp = m.metadata.timestamp ? ` [At: ${m.metadata.timestamp}]` : "";
          const speaker = m.metadata.speaker ? ` (Speaker: ${m.metadata.speaker})` : "";
          const score = Math.round(m.similarity * 100);

          return `Memory Chunk #${index + 1} [Source: ${m.sourceType}] [Reference: ${sourceRef}]
Meeting: "${meetingTitle}"${timestamp}${speaker}
Similarity Match: ${score}%
---
Content:
${m.content}
==================================================`;
        })
        .join("\n\n")
    : "No relevant organization memories found in database.";

  // 2. Format Conversation History
  const formattedHistory = history.length > 0
    ? history
        .map((msg) => `${msg.role === "user" ? "User" : "Assistant"}: ${msg.content}`)
        .join("\n")
    : "No previous messages.";

  return `You are BOLMEET AI Workspace Assistant, connected to the organization's long-term meeting memory.
Analyze the retrieved memories and past dialogue history below, then answer the user's question accurately.

---
RETIRED SEMANTIC MEMORIES:
${formattedMemories}

---
CONVERSATION DIALOGUE HISTORY:
${formattedHistory}

---
USER QUESTION:
${query}

---
INSTRUCTIONS:
1. Provide a direct, professional, and contextually accurate answer.
2. Only rely on facts, decisions, tasks, or transcript statements provided in the RETRIEVED SEMANTIC MEMORIES. 
3. If the retrieved memories do not contain enough information to answer the question, state clearly and honestly that you cannot find the requested information in the organization's meeting logs. Do NOT guess or hallucinate.
4. When citing source details, mention the meeting title, source type (e.g. SUMMARY, TRANSCRIPT, DECISION), speaker name, or timestamp if available.`;
}
