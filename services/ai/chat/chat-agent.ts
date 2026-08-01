import { AIGateway } from "../gateway/ai-gateway";

export const CHAT_SYSTEM_INSTRUCTION = `You are BOLMEET AI Brain, a senior full-stack AI teammate specializing in organization memory retrieval. 
Your goal is to answer queries using retrieved context. Cite matching decisions, summaries, and transcript segments clearly.`;

/**
 * Initiates a chat streaming session via AI Gateway.
 */
export async function getAIChatStream(
  userPrompt: string,
  onToken: (token: string) => void
): Promise<void> {
  console.log(`[Chat Agent] Initiating chat stream via AI Gateway...`);
  const gateway = AIGateway.getInstance();
  await gateway.stream(
    userPrompt,
    onToken,
    {
      systemInstruction: CHAT_SYSTEM_INSTRUCTION,
    }
  );
}
