import { Tool, ToolMetadata, ToolResult, AgentContext } from "../../types";
import { TaskInputSchema, TaskOutput } from "./schema";
import { generateAndSaveTasks } from "../../../ai/agents/task-agent";

export class TaskTool implements Tool {
  metadata(): ToolMetadata {
    return {
      id: "task-tool",
      name: "Task Tool",
      description: "Identifies meeting commitments and deliverables, creates structured tasks, and stores them in the database.",
      category: "extraction",
      version: "1.0.0",
      requiredInputs: ["meetingId"],
      estimatedCost: 4,
      executionType: "async",
      supportedEvents: ["meeting.completed", "transcript.updated"],
    };
  }

  async validate(inputs: Record<string, any>): Promise<{ success: boolean; errors?: string[] }> {
    const result = TaskInputSchema.safeParse(inputs);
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
    console.log(`[TaskTool] Starting execution with inputs:`, inputs);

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
      const extracted = await generateAndSaveTasks(meetingId);
      
      const output: TaskOutput = {
        extractedTasks: extracted.map((item) => ({
          title: item.title,
          description: item.description || "",
          assignedTo: item.assignedTo || null,
          deadline: item.deadline || null,
          confidence: item.confidence || 0.9,
        })),
      };

      console.log(`[TaskTool] Execution completed successfully in ${Date.now() - startTime}ms`);
      return {
        toolName: this.metadata().name,
        success: true,
        status: "SUCCESS",
        output,
        durationMs: Date.now() - startTime,
      };
    } catch (err: any) {
      console.error(`[TaskTool] Execution failed:`, err);
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "API_ERROR",
        error: err.message || "Failed to extract tasks",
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
