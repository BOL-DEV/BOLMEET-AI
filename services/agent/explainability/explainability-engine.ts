import { prisma } from "../../../lib/prisma";
import { WorkflowHistoryStore } from "../workflow/workflow-history";

export interface TrustMetrics {
  averageConfidence: number;
  workflowCompletionRate: number;
  successRate: number;
  totalWorkflows: number;
  completedWorkflows: number;
  failedWorkflows: number;
  mostUsedTools: { toolName: string; count: number }[];
  totalRetries: number;
}

export class ExplainabilityEngine {
  private static instance: ExplainabilityEngine;
  private history = WorkflowHistoryStore.getInstance();

  private constructor() {}

  public static getInstance(): ExplainabilityEngine {
    if (!ExplainabilityEngine.instance) {
      ExplainabilityEngine.instance = new ExplainabilityEngine();
    }
    return ExplainabilityEngine.instance;
  }

  /**
   * Generates clean human-readable explanations explaining why a tool was run.
   */
  public explainToolExecution(toolName: string, inputs: Record<string, any>): string {
    switch (toolName) {
      case "summary-tool":
        return `Meeting summary reports were prepared because the video conference recording concluded.`;
      case "decision-tool":
        return `Decisions were extracted to log official alignment shifts and product guidelines.`;
      case "task-tool":
        return `Tasks were generated because actionable team commitments were detected in the transcript.`;
      case "memory-tool":
        return `Semantic memories were searched to compile background context for "${inputs.query || "unknown context"}".`;
      case "slack-tool":
        return `Notifications were sent to Slack to broadcast deliverables to the #general channel.`;
      case "vision-tool":
        return `Screenshare frames were processed to identify visual diagrams and slide structures.`;
      case "search-tool":
        return `Database index search was run to query matching files or meeting records.`;
      default:
        return `Tool ${toolName} was executed to fulfill user goals.`;
    }
  }

  /**
   * Compiles high-level trust metrics mapping system health over time.
   */
  public async retrieveTrustMetrics(organizationId: string): Promise<TrustMetrics> {
    const runs = this.history.getAllWorkflowRuns().filter(r => r.triggerEvent.organizationId === organizationId);
    
    // Average confidence across decisions
    const decisions = await prisma.decision.findMany({
      where: {
        meeting: {
          organizationId,
        },
      },
      select: { confidence: true },
    });
    
    const tasks = await prisma.task.findMany({
      where: {
        meeting: {
          organizationId,
        },
      },
      select: { confidence: true },
    });

    let totalConf = 0;
    let countConf = 0;
    decisions.forEach(d => {
      totalConf += d.confidence;
      countConf++;
    });
    tasks.forEach(t => {
      totalConf += t.confidence;
      countConf++;
    });

    const averageConfidence = countConf > 0 ? (totalConf / countConf) : 1.0;

    const totalWorkflows = runs.length;
    const completedWorkflows = runs.filter(r => r.status === "COMPLETED").length;
    const failedWorkflows = runs.filter(r => r.status === "FAILED").length;
    const workflowCompletionRate = totalWorkflows > 0 ? (completedWorkflows / totalWorkflows) : 1.0;
    const successRate = workflowCompletionRate; // Identical rate

    // Most used tools
    const toolCounts: Record<string, number> = {};
    let totalRetries = 0;
    runs.forEach(r => {
      totalRetries += r.retryCount || 0;
      r.executedTools.forEach(tool => {
        toolCounts[tool] = (toolCounts[tool] || 0) + 1;
      });
    });

    const mostUsedTools = Object.entries(toolCounts)
      .map(([toolName, count]) => ({ toolName, count }))
      .sort((a, b) => b.count - a.count);

    return {
      averageConfidence,
      workflowCompletionRate,
      successRate,
      totalWorkflows,
      completedWorkflows,
      failedWorkflows,
      mostUsedTools,
      totalRetries,
    };
  }
}
export default ExplainabilityEngine;
