import { Tool, ToolMetadata, ToolResult, AgentContext } from "../../types";
import { DecisionInputSchema, DecisionOutput } from "./schema";
import { generateAndSaveDecisions } from "../../../ai/agents/decision-agent";

export class DecisionTool implements Tool {
  metadata(): ToolMetadata {
    return {
      id: "decision-tool",
      name: "Decision Tool",
      description: "Extracts business, technical, and general decisions from meeting transcript context and saves them to the database.",
      category: "extraction",
      version: "1.0.0",
      requiredInputs: ["meetingId"],
      estimatedCost: 4,
      executionType: "async",
      supportedEvents: ["meeting.completed"],
    };
  }

  async validate(inputs: Record<string, any>): Promise<{ success: boolean; errors?: string[] }> {
    const result = DecisionInputSchema.safeParse(inputs);
    if (!result.success) {
      return {
        success: false,
        errors: result.error.issues.map(i => `${i.path.join(".")}: ${i.message}`),
      };
    }
    return { success: true };
  }

  async execute(inputs: Record<string, any>, context: AgentContext): Promise<ToolResult> {
    const startTime = Date.now();
    console.log(`[DecisionTool] Starting execution with inputs:`, inputs);

    const validation = await this.validate(inputs);
    if (!validation.success) {
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "VALIDATION_FAILED",
        error: `Validation failed: ${validation.errors?.join(", ")}`,
        retryable: false,
        durationMs: Date.now() - startTime,
      };
    }

    try {
      const { meetingId } = inputs;
      const extracted = await generateAndSaveDecisions(meetingId);
      
      const output: DecisionOutput = {
        decisions: extracted.map((item) => ({
          decision: item.decision,
          context: item.context || "",
          participants: item.participants || [],
          timestamp: item.timestamp || "",
          confidence: item.confidence || 0.9,
        })),
      };

      console.log(`[DecisionTool] Execution completed successfully in ${Date.now() - startTime}ms`);
      return {
        toolName: this.metadata().name,
        success: true,
        status: "SUCCESS",
        output,
        durationMs: Date.now() - startTime,
      };
    } catch (err: any) {
      console.error(`[DecisionTool] Execution failed:`, err);
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "API_ERROR",
        error: err.message || "Failed to extract decisions",
        retryable: true,
        durationMs: Date.now() - startTime,
      };
    }
  }

  serialize(): Record<string, any> {
    return {
      metadata: this.metadata(),
    };
  }
}
