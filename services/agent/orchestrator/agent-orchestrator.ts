import { ToolRegistry } from "../registry/tool-registry";
import { AgentExecutor } from "../executor/agent-executor";
import { QwenProvider } from "../../ai/providers/qwen/client";
import { loadPromptAsset } from "../prompts/prompt-loader";
import { buildStandardizedContext } from "./context-builder";
import { TelemetryService } from "../telemetry";
import { cleanAndParseJSON } from "../../ai/utils";
import { AgentContext, AgentResponse, ExecutionPlan, ExecutionStep, ToolResult } from "../types";
import crypto from "crypto";

export class AgentOrchestrator {
  private registry = ToolRegistry.getInstance();
  private executor = new AgentExecutor();
  private qwen = new QwenProvider();
  private telemetry = TelemetryService.getInstance();

  /**
   * Main entrypoint for Qwen-powered Agent teammate interactions.
   * Runs the complete: Observe -> Think -> Plan -> Select -> Execute -> Review -> Respond loop.
   */
  public async process(userInput: string, context: AgentContext): Promise<AgentResponse> {
    const requestId = crypto.randomUUID();
    const startTime = Date.now();
    let qwenLatencyMs = 0;
    
    console.log(`[Agent Orchestrator] [Request: ${requestId}] Initializing reasoning cycle for intent: "${userInput}"`);

    // Live Timeline Progress Construction
    let timelineLines: string[] = [
      "🟢 Understanding your request...",
      "✓ Goal identified",
      "──────────────────────────",
    ];

    // 1. Observe: Load standardized reasoning context from database
    const standardizedContext = await buildStandardizedContext({ query: userInput }, context);
    
    // Discover available tools from registry
    const tools = this.registry.getAllTools().map(t => t.metadata());

    // Load prompt assets
    const plannerSystem = loadPromptAsset("planner.md");
    const tenantBoundary = loadPromptAsset("organization-agent.md");
    const plannerSystemWithTenant = `${plannerSystem}\n\n${tenantBoundary}`;

    const userPrompt = `
Context State:
${JSON.stringify(standardizedContext, null, 2)}

User Request: "${userInput}"
`;

    // 2. Think & Plan: Pass context to Qwen to build execution steps
    let plan: ExecutionPlan = { steps: [] };
    let thought = "Analyzing request to map tasks.";
    let planSuccess = false;

    timelineLines.push("🧠 Building execution plan...");

    try {
      const qwenStart = Date.now();
      const qwenPlanOutput = await this.qwen.generate(
        `${plannerSystemWithTenant}\n\n${userPrompt}`,
        { temperature: 0.2 }
      );
      qwenLatencyMs += Date.now() - qwenStart;

      const parsedPlan = cleanAndParseJSON(qwenPlanOutput);
      thought = parsedPlan.thought || thought;
      
      const mappedSteps: ExecutionStep[] = (parsedPlan.steps || []).map((step: any, idx: number) => ({
        id: step.id || `step_${idx}`,
        toolName: step.toolName,
        status: "PENDING",
        input: step.input || {},
        dependsOn: step.dependsOn || [],
      }));

      plan = { steps: mappedSteps };
      planSuccess = plan.steps.length > 0;

      for (const step of plan.steps) {
        // Expose user-friendly planning progress lines
        timelineLines.push(`✓ Plan step: ${step.toolName}`);
      }
    } catch (err: any) {
      console.error(`[Agent Orchestrator] Planning failed:`, err);
      thought = `Failed to formulate plan: ${err.message}`;
      timelineLines.push(`❌ Planning failure: ${err.message}`);
    }

    timelineLines.push("──────────────────────────");

    if (!planSuccess) {
      this.telemetry.logEvent({
        requestId,
        meetingId: context.meetingId,
        selectedTools: [],
        modelLatencyMs: qwenLatencyMs,
        executionDurationMs: Date.now() - startTime,
        success: false,
      });

      return {
        success: false,
        response: "I couldn't formulate a plan to answer your request. Please try asking again with a specific task.",
        timeline: timelineLines.join("\n"),
        trace: {
          thought,
          plan,
          executionLogs: [],
          validationNotes: "Zero steps planned or planning engine failed.",
        },
      };
    }

    // 3. Execute: Delegate plan running to the Agent Executor
    timelineLines.push("⚡ Executing tools...");
    const executionLogs = await this.executor.executePlan(plan, context);

    for (const step of plan.steps) {
      if (step.status === "COMPLETED") {
        timelineLines.push(`✓ Completed: ${step.toolName}`);
      } else {
        timelineLines.push(`❌ Failed: ${step.toolName}`);
      }
    }
    timelineLines.push("──────────────────────────");

    // 4. Review: Evaluate execution outputs via Qwen
    timelineLines.push("🔍 Reviewing results...");
    const reviewerSystem = loadPromptAsset("reviewer.md");
    const reviewerPrompt = `
Original Request: "${userInput}"
Context:
${JSON.stringify(standardizedContext, null, 2)}

Execution Plan Steps & Results:
${JSON.stringify(plan.steps, null, 2)}
`;

    let responseMarkdown = "";
    let reviewSuccess = false;
    let validationNotes = "Review successfully parsed.";

    try {
      const qwenStart = Date.now();
      const reviewOutput = await this.qwen.generate(
        `${reviewerSystem}\n\n${reviewerPrompt}`,
        { temperature: 0.3 }
      );
      qwenLatencyMs += Date.now() - qwenStart;

      const parsedReview = cleanAndParseJSON(reviewOutput);
      responseMarkdown = parsedReview.response || "Task completed successfully.";
      reviewSuccess = parsedReview.complete ?? true;
      
      timelineLines.push("✓ Final answer compiled");
    } catch (err: any) {
      console.error(`[Agent Orchestrator] Review cycle failed:`, err);
      validationNotes = `Review cycle crashed: ${err.message}`;
      responseMarkdown = `### 🤖 BOL Agent Summary\n\nI have successfully executed the steps, but encountered a parser error when formatting the response. Individual step outputs:\n\n` +
        plan.steps.map(s => `- **${s.toolName}**: ${s.status} ${s.error ? `(Error: ${s.error})` : ""}`).join("\n");
      reviewSuccess = plan.steps.every(s => s.status === "COMPLETED");
      timelineLines.push(`⚠️ Warning: Formatting fallback triggered`);
    }

    timelineLines.push("──────────────────────────");
    timelineLines.push("✅ Final answer ready.");

    // 5. Telemetry: Log metrics
    this.telemetry.logEvent({
      requestId,
      meetingId: context.meetingId,
      selectedTools: plan.steps.map(s => s.toolName),
      modelLatencyMs: qwenLatencyMs,
      executionDurationMs: Date.now() - startTime,
      success: reviewSuccess,
    });

    return {
      success: reviewSuccess,
      response: responseMarkdown,
      timeline: timelineLines.join("\n"),
      trace: {
        thought,
        plan,
        executionLogs,
        validationNotes,
      },
    };
  }
}
export default AgentOrchestrator;
