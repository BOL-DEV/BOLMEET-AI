import { Tool, ToolMetadata, ToolResult, AgentContext } from "../../types";
import { MemoryInputSchema, MemoryOutput } from "./schema";
import { searchMemories } from "../../../ai/memory/retrieval";

export class MemoryTool implements Tool {
  metadata(): ToolMetadata {
    return {
      id: "memory-tool",
      name: "Memory Tool",
      description: "Performs vector semantic searches on the organization's stored meeting memories based on query similarity.",
      category: "search",
      version: "1.0.0",
      requiredInputs: ["query"],
      estimatedCost: 2,
      executionType: "sync",
      supportedEvents: ["meeting.completed", "agent.query"],
    };
  }

  async validate(inputs: Record<string, any>): Promise<{ success: boolean; errors?: string[] }> {
    const result = MemoryInputSchema.safeParse(inputs);
    if (!result.success) {
      return {
        success: false,
        errors: result.error.issues.map(i => `${i.path.join(".")}: ${i.message}`),
      };
    }
    return { success: true };
  }

  async execute(inputs: Record<string, any>, context: AgentContext): Promise<ToolResult> {
    const startTimeMs = Date.now();
    console.log(`[MemoryTool] Starting execution with inputs:`, inputs);

    const validation = await this.validate(inputs);
    if (!validation.success) {
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "VALIDATION_FAILED",
        error: `Validation failed: ${validation.errors?.join(", ")}`,
        retryable: false,
        durationMs: Date.now() - startTimeMs,
      };
    }

    const { query, limit = 5 } = inputs;
    const organizationId = context.organizationId;

    if (!organizationId) {
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "VALIDATION_FAILED",
        error: "Context organizationId is required to search memories",
        retryable: false,
        durationMs: Date.now() - startTimeMs,
      };
    }

    try {
      const results = await searchMemories(query, organizationId, limit);
      
      const relatedMeetings = results
        .map(r => r.metadata?.meetingTitle)
        .filter((val): val is string => typeof val === "string");
      
      const uniqueMeetings = Array.from(new Set(relatedMeetings));

      const output: MemoryOutput = {
        retrievedMemories: results.map((r) => ({
          content: r.content,
          similarity: r.similarity,
          sourceType: r.sourceType,
        })),
        relatedMeetings: uniqueMeetings,
        semanticMatches: results.length,
      };

      console.log(`[MemoryTool] Execution completed successfully in ${Date.now() - startTimeMs}ms`);
      return {
        toolName: this.metadata().name,
        success: true,
        status: "SUCCESS",
        output,
        durationMs: Date.now() - startTimeMs,
      };
    } catch (err: any) {
      console.error(`[MemoryTool] Execution failed:`, err);
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "API_ERROR",
        error: err.message || "Failed to search memories",
        retryable: true,
        durationMs: Date.now() - startTimeMs,
      };
    }
  }

  serialize(): Record<string, any> {
    return {
      metadata: this.metadata(),
    };
  }
}
