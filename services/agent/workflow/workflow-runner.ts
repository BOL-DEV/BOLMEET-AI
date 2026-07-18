import { ToolRegistry } from "../registry/tool-registry";
import { AgentContext, ExecutionPlan, ExecutionStep, ToolResult } from "../types";

export class WorkflowRunner {
  private registry = ToolRegistry.getInstance();
  private maxRetries = 3;

  public async executePlan(
    plan: ExecutionPlan,
    context: AgentContext,
    onProgressUpdate?: (step: ExecutionStep) => void
  ): Promise<{ logs: ToolResult[]; retryCount: number }> {
    const logs: ToolResult[] = [];
    let totalRetries = 0;

    console.log(`[WorkflowRunner] Initiating workflow execution plan containing ${plan.steps.length} steps`);

    for (const step of plan.steps) {
      step.status = "RUNNING";
      if (onProgressUpdate) onProgressUpdate(step);

      const tool = this.registry.getTool(step.toolName);
      if (!tool) {
        const errMsg = `Tool not found in registry: ${step.toolName}`;
        step.status = "FAILED";
        step.error = errMsg;
        if (onProgressUpdate) onProgressUpdate(step);
        logs.push({
          toolName: step.toolName,
          success: false,
          error: errMsg,
          status: "ERROR",
        });
        continue;
      }

      let attempt = 0;
      let stepSuccess = false;
      let stepResult: ToolResult | null = null;

      while (attempt <= this.maxRetries && !stepSuccess) {
        if (attempt > 0) {
          totalRetries++;
          console.log(`[WorkflowRunner] Retrying tool ${step.toolName} (Attempt ${attempt}/${this.maxRetries})`);
        }

        const start = Date.now();
        try {
          const validation = await tool.validate(step.input);
          if (!validation.success) {
            throw new Error(`Inputs validation failed: ${JSON.stringify(validation.errors)}`);
          }

          stepResult = await tool.execute(step.input, context);
          stepResult.durationMs = Date.now() - start;

          if (stepResult.success) {
            stepSuccess = true;
          } else {
            throw new Error(stepResult.error || "Tool execution returned failed status");
          }
        } catch (err: any) {
          attempt++;
          const duration = Date.now() - start;
          stepResult = {
            toolName: step.toolName,
            success: false,
            error: err.message,
            status: "ERROR",
            durationMs: duration,
          };
        }
      }

      if (stepSuccess && stepResult) {
        step.status = "COMPLETED";
        step.output = stepResult.output;
        if (onProgressUpdate) onProgressUpdate(step);
        logs.push(stepResult);
      } else {
        step.status = "FAILED";
        step.error = stepResult?.error || "All retry attempts exhausted";
        if (onProgressUpdate) onProgressUpdate(step);
        if (stepResult) {
          logs.push(stepResult);
        }
      }
    }

    return { logs, retryCount: totalRetries };
  }
}
export default WorkflowRunner;
