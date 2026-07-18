import { Tool, ToolMetadata, ToolResult, AgentContext } from "../../types";
import { TranscriptInputSchema, TranscriptOutput } from "./schema";
import { processAndSaveTranscript } from "../../../ai/transcription/processor";

export class TranscriptTool implements Tool {
  metadata(): ToolMetadata {
    return {
      id: "transcript-tool",
      name: "Transcript Tool",
      description: "Processes and saves a new transcript segment detected during a live meeting to the database.",
      category: "storage",
      version: "1.0.0",
      requiredInputs: ["meetingId", "speakerName", "content"],
      estimatedCost: 1,
      executionType: "sync",
      supportedEvents: ["meeting.completed", "transcript.updated"],
    };
  }

  async validate(inputs: Record<string, any>): Promise<{ success: boolean; errors?: string[] }> {
    const result = TranscriptInputSchema.safeParse(inputs);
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
    console.log(`[TranscriptTool] Starting execution with inputs:`, inputs);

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

    try {
      const savedRecord = await processAndSaveTranscript({
        meetingId: inputs.meetingId,
        speakerName: inputs.speakerName,
        content: inputs.content,
        startTime: Number(inputs.startTime) || 0,
        endTime: Number(inputs.endTime) || 0,
        confidence: Number(inputs.confidence) || 1.0,
      });

      if (!savedRecord) {
        return {
          toolName: this.metadata().name,
          success: false,
          status: "ERROR",
          errorCode: "API_ERROR",
          error: "Transcript segment was filtered out (empty content) or could not be saved",
          retryable: false,
          durationMs: Date.now() - startTimeMs,
        };
      }

      const output: TranscriptOutput = {
        id: savedRecord.id,
        meetingId: savedRecord.meetingId,
        speakerName: savedRecord.speakerName,
        content: savedRecord.content,
        startTime: savedRecord.startTime,
        endTime: savedRecord.endTime,
        confidence: savedRecord.confidence,
        createdAt: savedRecord.createdAt.toISOString(),
      };

      console.log(`[TranscriptTool] Execution completed successfully in ${Date.now() - startTimeMs}ms`);
      return {
        toolName: this.metadata().name,
        success: true,
        status: "SUCCESS",
        output,
        durationMs: Date.now() - startTimeMs,
      };
    } catch (err: any) {
      console.error(`[TranscriptTool] Execution failed:`, err);
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "API_ERROR",
        error: err.message || "Failed to process and save transcript segment",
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
