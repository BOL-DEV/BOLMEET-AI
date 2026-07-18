import { ToolRegistry } from "../registry/tool-registry";
import { AgentContext, ExecutionPlan, ToolResult } from "../types";

export class AgentExecutor {
  private registry = ToolRegistry.getInstance();

  /**
   * Executes a list of structured steps sequentially or in parallel based on plan topology.
   */
  public async executePlan(plan: ExecutionPlan, context: AgentContext): Promise<ToolResult[]> {
    const results: ToolResult[] = [];

    console.log(`[Agent Executor] Initiating execution loop for plan containing ${plan.steps.length} steps`);

    for (const step of plan.steps) {
      step.status = "RUNNING";
      console.log(`[Agent Executor] Starting execution step: ${step.id} (Tool: ${step.toolName})`);

      const tool = this.registry.getTool(step.toolName);
      if (!tool) {
        const errMsg = `Tool not found in registry: ${step.toolName}`;
        console.error(`[Agent Executor] Step ${step.id} failed: ${errMsg}`);
        step.status = "FAILED";
        step.error = errMsg;
        
        results.push({
          toolName: step.toolName,
          success: false,
          error: errMsg,
        });
        continue;
      }

      try {
        // Resolve step inputs dynamically (could expand to inject values from previous step outputs)
        const resolvedInputs = { ...step.input };

        const outcome = await tool.execute(resolvedInputs, context);
        results.push(outcome);

        if (outcome.success) {
          step.status = "COMPLETED";
          step.output = outcome.output;
          console.log(`[Agent Executor] Step ${step.id} completed successfully`);
        } else {
          step.status = "FAILED";
          step.error = outcome.error;
          console.error(`[Agent Executor] Step ${step.id} execution failed: ${outcome.error}`);
        }
      } catch (err: any) {
        const errorText = err.message || "Unknown error during tool execution";
        step.status = "FAILED";
        step.error = errorText;
        console.error(`[Agent Executor] Step ${step.id} crashed:`, err);
        
        results.push({
          toolName: step.toolName,
          success: false,
          error: errorText,
        });
      }
    }

    return results;
  }
}
