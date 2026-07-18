import { Tool, ToolMetadata, ToolResult, AgentContext } from "../../types";
import { SummaryInputSchema, SummaryOutput } from "./schema";
import { generateAndSaveReport } from "../../../ai/agents/report-agent";

export class SummaryTool implements Tool {
  metadata(): ToolMetadata {
    return {
      id: "summary-tool",
      name: "Summary Tool",
      description: "Generates a structured meeting summary, key points, and visual insights for a completed meeting and saves it to the database.",
      category: "analysis",
      version: "1.0.0",
      requiredInputs: ["meetingId"],
      estimatedCost: 5,
      executionType: "async",
      supportedEvents: ["meeting.completed"],
    };
  }

  async validate(inputs: Record<string, any>): Promise<{ success: boolean; errors?: string[] }> {
    const result = SummaryInputSchema.safeParse(inputs);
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
    console.log(`[SummaryTool] Starting execution with inputs:`, inputs);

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
      const report = await generateAndSaveReport(meetingId);
      
      const output: SummaryOutput = {
        summary: report.summary,
        topics: report.topics,
        keyPoints: report.keyPoints,
        visualInsights: report.visualInsights,
        confidence: 0.95,
      };

      console.log(`[SummaryTool] Execution completed successfully in ${Date.now() - startTime}ms`);
      return {
        toolName: this.metadata().name,
        success: true,
        status: "SUCCESS",
        output,
        durationMs: Date.now() - startTime,
      };
    } catch (err: any) {
      console.error(`[SummaryTool] Execution failed:`, err);
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "API_ERROR",
        error: err.message || "Failed to generate meeting report",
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
