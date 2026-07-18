import { Tool, ToolMetadata, ToolResult, AgentContext } from "../../types";
import { VisionInputSchema, VisionOutput } from "./schema";
import { analyzeShareScreenshot } from "../../../ai/vision/vision-agent";

export class VisionTool implements Tool {
  metadata(): ToolMetadata {
    return {
      id: "vision-tool",
      name: "Vision Tool",
      description: "Analyzes screenshot image buffers of meetings/screenshares, performing OCR and classification of screen elements.",
      category: "vision",
      version: "1.0.0",
      requiredInputs: ["imageBuffer"],
      estimatedCost: 3,
      executionType: "async",
      supportedEvents: ["screenshot.captured"],
    };
  }

  async validate(inputs: Record<string, any>): Promise<{ success: boolean; errors?: string[] }> {
    const result = VisionInputSchema.safeParse(inputs);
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
    console.log(`[VisionTool] Starting execution with inputs:`, inputs);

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
      const { imageBuffer, transcriptContext = "" } = inputs;
      const res = await analyzeShareScreenshot(imageBuffer, transcriptContext);
      
      const output: VisionOutput = {
        screenshotDescription: res.description || "",
        detectedArtifacts: res.extractedText ? [res.extractedText] : [],
        slideChanges: true,
        confidence: 0.9,
      };

      console.log(`[VisionTool] Execution completed successfully in ${Date.now() - startTimeMs}ms`);
      return {
        toolName: this.metadata().name,
        success: true,
        status: "SUCCESS",
        output,
        durationMs: Date.now() - startTimeMs,
      };
    } catch (err: any) {
      console.error(`[VisionTool] Execution failed:`, err);
      return {
        toolName: this.metadata().name,
        success: false,
        status: "ERROR",
        errorCode: "API_ERROR",
        error: err.message || "Failed to analyze screenshare screenshot",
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
