import { PlatformEventPayload } from "../events/event-types";
import { AgentOrchestrator } from "../orchestrator/agent-orchestrator";
import { WorkflowHistoryStore, WorkflowRun, InboxItem } from "./workflow-history";
import crypto from "crypto";

export class WorkflowEngine {
  private static instance: WorkflowEngine;
  private orchestrator = new AgentOrchestrator();
  private history = WorkflowHistoryStore.getInstance();

  private constructor() {}

  public static getInstance(): WorkflowEngine {
    if (!WorkflowEngine.instance) {
      WorkflowEngine.instance = new WorkflowEngine();
    }
    return WorkflowEngine.instance;
  }

  /**
   * Receives incoming platform events and triggers proactive workflows.
   */
  public async handleEvent(event: PlatformEventPayload): Promise<string> {
    const workflowId = crypto.randomUUID();
    const startTime = Date.now();
    
    console.log(`[WorkflowEngine] Starting autonomous workflow run: ${workflowId} triggered by event ${event.eventType}`);

    // Map trigger events to intent prompts for the reasoning planner
    let intentQuery = "";
    let title = "Autonomous workflow triggered";
    let docType = "general updates";

    switch (event.eventType) {
      case "meeting.completed":
        intentQuery = `Extract meeting summary, decisions, task items and dispatch slack message for meeting: ${event.meetingId}`;
        title = "Post-Meeting Digest Compiled";
        docType = "meeting summary";
        break;
      case "task.overdue":
        intentQuery = `Retrieve background details and prepare urgency reminders for task: ${event.taskId}`;
        title = "Overdue Deliverable Alert";
        docType = "task reminder";
        break;
      case "user.request":
        intentQuery = event.metadata?.query || "Analyze organization activities";
        title = "User Workspace Request Run";
        docType = "on-demand request";
        break;
      default:
        intentQuery = `Evaluate context changes for event: ${event.eventType}`;
        break;
    }

    const context = {
      organizationId: event.organizationId,
      meetingId: event.meetingId || null,
      userId: event.userId || null,
    };

    // Save initial running record to history
    const initialRunRecord: WorkflowRun = {
      workflowId,
      triggerEvent: event,
      plan: { steps: [] },
      executedTools: [],
      durationMs: 0,
      status: "RUNNING",
      resultSummary: "Thinking and planning step sequence...",
      retryCount: 0,
      timestamp: new Date().toISOString(),
    };
    this.history.saveWorkflowRun(initialRunRecord);

    try {
      // Execute the full observe -> reason -> plan -> execute -> review loop in orchestrator
      const outcome = await this.orchestrator.process(intentQuery, context);

      const endTime = Date.now();
      const finalRunRecord: WorkflowRun = {
        workflowId,
        triggerEvent: event,
        plan: outcome.trace?.plan || { steps: [] },
        executedTools: outcome.trace?.plan.steps.map(s => s.toolName) || [],
        durationMs: endTime - startTime,
        status: outcome.success ? "COMPLETED" : "FAILED",
        resultSummary: outcome.response,
        retryCount: 0, // Retries are internally run by step executors
        timestamp: new Date().toISOString(),
      };
      this.history.saveWorkflowRun(finalRunRecord);

      // On successful run, publish results to user's BOL Inbox
      if (outcome.success) {
        const inboxItem: InboxItem = {
          id: crypto.randomUUID(),
          title,
          description: `Intelligent workflow execution succeeded. Type: ${docType}.`,
          relatedMeetingId: event.meetingId || null,
          timestamp: new Date().toISOString(),
          suggestedActions: [
            "View summary updates on Dashboard",
            "Review action items status",
            "Verify Slack notifications",
          ],
        };
        this.history.saveInboxItem(inboxItem);
      }

      return outcome.response;
    } catch (err: any) {
      console.error(`[WorkflowEngine] Autonomous workflow ${workflowId} failed:`, err);
      const endTime = Date.now();
      const errorRunRecord: WorkflowRun = {
        workflowId,
        triggerEvent: event,
        plan: { steps: [] },
        executedTools: [],
        durationMs: endTime - startTime,
        status: "FAILED",
        resultSummary: `Execution error: ${err.message}`,
        retryCount: 0,
        timestamp: new Date().toISOString(),
      };
      this.history.saveWorkflowRun(errorRunRecord);
      throw err;
    }
  }
}
export default WorkflowEngine;
